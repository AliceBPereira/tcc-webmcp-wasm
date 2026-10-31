import crypto from 'node:crypto';
import http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createWebMcpBridgeServer, normalizeAllowedOrigin } from './webmcp-bridge.mjs';

function rawUpgradeRequest({ port, path = '/ws', origin, host }) {
  return new Promise((resolve, reject) => {
    const wsKey = crypto.randomBytes(16).toString('base64');
    const headers = {
      Host: host ?? `127.0.0.1:${port}`,
      Upgrade: 'websocket',
      Connection: 'Upgrade',
      'Sec-WebSocket-Key': wsKey,
      'Sec-WebSocket-Version': '13',
    };
    if (origin !== undefined) {
      headers.Origin = origin;
    }

    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path,
      method: 'GET',
      headers,
    });

    req.on('response', (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode ?? 0,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });

    req.on('upgrade', (_res, socket) => {
      socket.destroy();
      resolve({ statusCode: 101, body: '' });
    });

    req.on('error', reject);
    req.end();
  });
}

function encodeClientTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const maskKey = crypto.randomBytes(4);
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i += 1) {
    masked[i] = payload[i] ^ maskKey[i & 3];
  }

  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x81, 0x80 | payload.length]);
  } else {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  }

  return Buffer.concat([header, maskKey, masked]);
}

function decodeServerFrames(buffer) {
  const frames = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const opcode = buffer[offset] & 0x0f;
    let len = buffer[offset + 1] & 0x7f;
    let headerLen = 2;
    if (len === 126) {
      if (offset + 4 > buffer.length) break;
      len = buffer.readUInt16BE(offset + 2);
      headerLen = 4;
    }
    if (offset + headerLen + len > buffer.length) break;
    frames.push({
      opcode,
      payload: buffer.subarray(offset + headerLen, offset + headerLen + len),
    });
    offset += headerLen + len;
  }
  return frames;
}

describe('webmcp-bridge server security & MCP protocol', () => {
  const activeBridges = [];

  afterEach(async () => {
    while (activeBridges.length > 0) {
      const bridge = activeBridges.pop();
      await bridge?.stop();
    }
  });

  it('requires https:// for non-loopback origins in normalizeAllowedOrigin', () => {
    expect(normalizeAllowedOrigin('http://localhost:5173')).toBe('http://localhost:5173');
    expect(normalizeAllowedOrigin('http://127.0.0.1:5173')).toBe('http://127.0.0.1:5173');
    expect(normalizeAllowedOrigin('https://tic-tac-toe.vercel.app/chess')).toBe('https://tic-tac-toe.vercel.app');
    expect(normalizeAllowedOrigin('http://tic-tac-toe.vercel.app')).toBeNull();
    expect(normalizeAllowedOrigin('http://192.168.1.50:5173')).toBeNull();
  });

  it('binds strictly to 127.0.0.1 and blocks untrusted Origin, missing Origin, DNS rebinding, and HTTP CSRF', async () => {
    const bridge = createWebMcpBridgeServer({
      port: 0,
      pairingToken: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4',
      allowedOrigins: ['https://my-chess-game.vercel.app'],
      log: () => {},
    });
    activeBridges.push(bridge);
    const port = await bridge.start();

    const address = bridge.server.address();
    expect(typeof address === 'object' && address?.address).toBe('127.0.0.1');

    const noOrigin = await rawUpgradeRequest({ port });
    expect(noOrigin.statusCode).toBe(403);

    const evilOrigin = await rawUpgradeRequest({
      port,
      origin: 'https://evil-attacker.vercel.app',
    });
    expect(evilOrigin.statusCode).toBe(403);

    const spoofedHost = await rawUpgradeRequest({
      port,
      origin: 'http://localhost:5173',
      host: `evil.rebind.example:${port}`,
    });
    expect(spoofedHost.statusCode).toBe(403);

    const csrfAttempt = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: '/mcp',
          method: 'POST',
          headers: {
            Host: `127.0.0.1:${port}`,
            Origin: 'https://evil.example',
            'Sec-Fetch-Site': 'cross-site',
            'x-mcp-ipc-secret': bridge.ipcSecret,
            'Content-Type': 'application/json',
          },
        },
        (res) => resolve(res.statusCode ?? 0),
      );
      req.on('error', reject);
      req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }));
    });
    expect(csrfAttempt).toBe(403);
  });

  it('rejects wrong pairing token (4001) and routes authenticated MCP tool calls end-to-end', async () => {
    const validToken = 'f0e1d2c3b4a5968778695a4b3c2d1e0ff0e1d2c3b4a59687';
    const bridge = createWebMcpBridgeServer({
      port: 0,
      pairingToken: validToken,
      allowedOrigins: ['https://my-chess-game.vercel.app'],
      log: () => {},
    });
    activeBridges.push(bridge);
    const port = await bridge.start();

    const wrongTokenCloseCode = await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1',
        port,
        path: '/ws',
        method: 'GET',
        headers: {
          Host: `127.0.0.1:${port}`,
          Origin: 'https://my-chess-game.vercel.app',
          Upgrade: 'websocket',
          Connection: 'Upgrade',
          'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
          'Sec-WebSocket-Version': '13',
        },
      });

      req.on('upgrade', (_res, socket) => {
        let incoming = Buffer.alloc(0);
        socket.on('data', (chunk) => {
          incoming = Buffer.concat([incoming, chunk]);
          for (const frame of decodeServerFrames(incoming)) {
            if (frame.opcode === 0x08 && frame.payload.length >= 2) {
              socket.destroy();
              resolve(frame.payload.readUInt16BE(0));
            }
          }
        });
        socket.write(encodeClientTextFrame(JSON.stringify({ type: 'auth', token: 'wrong-token-1234567890' })));
      });

      req.on('error', reject);
      req.end();
    });
    expect(wrongTokenCloseCode).toBe(4001);

    await new Promise((resolve, reject) => {
      const req = http.request({
        hostname: '127.0.0.1',
        port,
        path: '/ws',
        method: 'GET',
        headers: {
          Host: `127.0.0.1:${port}`,
          Origin: 'https://my-chess-game.vercel.app',
          Upgrade: 'websocket',
          Connection: 'Upgrade',
          'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
          'Sec-WebSocket-Version': '13',
        },
      });

      req.on('upgrade', (_res, socket) => {
        let incoming = Buffer.alloc(0);

        socket.on('data', async (chunk) => {
          incoming = Buffer.concat([incoming, chunk]);
          const frames = decodeServerFrames(incoming);
          incoming = Buffer.alloc(0);

          for (const frame of frames) {
            if (frame.opcode !== 0x01) continue;
            const msg = JSON.parse(frame.payload.toString('utf8'));

            if (msg.type === 'auth_ok') {
              const listRes = await bridge.handleMcpJsonRpcMessage({
                jsonrpc: '2.0',
                id: 1,
                method: 'tools/list',
              });
              const toolNames = listRes.result.tools.map((t) => t.name);
              expect(toolNames).toContain('play_move');
              expect(toolNames).toContain('play_chess_move');
              expect(toolNames).toContain('switch_active_game');

              const rpcResult = await bridge.handleMcpJsonRpcMessage({
                jsonrpc: '2.0',
                id: 2,
                method: 'tools/call',
                params: {
                  name: 'play_chess_move',
                  arguments: { fromSquare: 'e2', toSquare: 'e4' },
                },
              });

              const parsedContent = JSON.parse(rpcResult.result.content[0].text);
              expect(rpcResult.result.isError).toBe(false);
              expect(parsedContent).toEqual({
                ok: true,
                playedMove: { fromSquare: 'e2', toSquare: 'e4', san: 'e4' },
              });

              socket.destroy();
              resolve();
            } else if (msg.type === 'call_tool') {
              expect(msg.name).toBe('play_chess_move');
              expect(msg.arguments).toEqual({ fromSquare: 'e2', toSquare: 'e4' });
              socket.write(
                encodeClientTextFrame(
                  JSON.stringify({
                    type: 'tool_result',
                    requestId: msg.requestId,
                    result: {
                      ok: true,
                      playedMove: { fromSquare: 'e2', toSquare: 'e4', san: 'e4' },
                    },
                  }),
                ),
              );
            }
          }
        });

        socket.write(
          encodeClientTextFrame(
            JSON.stringify({
              type: 'auth',
              token: validToken,
              currentPath: '/chess',
              tools: ['play_chess_move', 'get_chess_state'],
            }),
          ),
        );
      });

      req.on('error', reject);
      req.end();
    });
  });
});
