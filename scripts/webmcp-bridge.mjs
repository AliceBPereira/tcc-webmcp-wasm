#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SESSION_FILE_PATH = path.join(PROJECT_ROOT, '.webmcp-bridge.local');

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const DEFAULT_PORT = 4318;
const MAX_WS_FRAME_BYTES = 64 * 1024;
const MAX_WS_MESSAGE_BYTES = 128 * 1024;
const MAX_HTTP_BODY_BYTES = 128 * 1024;
const DEFAULT_AUTH_TIMEOUT_MS = 4000;
const DEFAULT_TOOL_TIMEOUT_MS = 15000;
const MAX_AUTH_FAILURES_PER_WINDOW = 5;
const AUTH_FAILURE_WINDOW_MS = 60_000;

const DEFAULT_LOCAL_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

const CELL_IDS = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

const CHESS_SQUARES = [
  'a8', 'b8', 'c8', 'd8', 'e8', 'f8', 'g8', 'h8',
  'a7', 'b7', 'c7', 'd7', 'e7', 'f7', 'g7', 'h7',
  'a6', 'b6', 'c6', 'd6', 'e6', 'f6', 'g6', 'h6',
  'a5', 'b5', 'c5', 'd5', 'e5', 'f5', 'g5', 'h5',
  'a4', 'b4', 'c4', 'd4', 'e4', 'f4', 'g4', 'h4',
  'a3', 'b3', 'c3', 'd3', 'e3', 'f3', 'g3', 'h3',
  'a2', 'b2', 'c2', 'd2', 'e2', 'f2', 'g2', 'h2',
  'a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1', 'h1',
];

const PROMOTION_INPUTS = ['queen', 'rook', 'bishop', 'knight'];
const CHESS_TIME_CONTROLS = ['1+0', '2+1', '3+0', '3+2', '5+0', '5+3', '10+0', '15+10', 'unlimited'];

export const BRIDGE_TOOLS = [
  {
    name: 'get_bridge_status',
    description:
      'Check whether a local browser tab is currently paired with the localhost WebMCP bridge, including its origin, active game route, and registered tools.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_active_game',
    description:
      'Inspect which game route is currently open in the paired browser tab (/ for Tic-Tac-Toe, /chess for Chess) and list the active WebMCP tools.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'switch_active_game',
    description:
      'Navigate the paired browser tab between Tic-Tac-Toe (/) and Chess (/chess) so its controller and WebMCP tools become active.',
    inputSchema: {
      type: 'object',
      properties: {
        game: {
          type: 'string',
          enum: ['tic-tac-toe', 'chess'],
          description: 'Target game to open in the paired browser tab.',
        },
      },
      required: ['game'],
    },
  },
  // Tic-Tac-Toe WebMCP tools
  {
    name: 'get_game_state',
    description:
      'Read the live tic-tac-toe match state, including the board, turn, score, and legal moves.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'configure_match',
    description:
      'Set the tic-tac-toe match mode and human marker. This restarts the current round but keeps the score.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['pvp', 'vs-computer'],
          description: 'Choose pvp for two players/agent turns or vs-computer to play against the built-in AI.',
        },
        humanPlayer: {
          type: 'string',
          enum: ['X', 'O'],
          description: 'Choose the human marker. In pvp this value is stored but only matters in vs-computer mode.',
        },
      },
      required: ['mode', 'humanPlayer'],
    },
  },
  {
    name: 'clear_board',
    description: 'Clear the current tic-tac-toe round and keep the score.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'reset_score',
    description: 'Reset the tic-tac-toe board and both scores to start a fresh match.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'play_move',
    description:
      'Place the current turn marker on an empty tic-tac-toe cell and immediately update the board state.',
    inputSchema: {
      type: 'object',
      properties: {
        cell: {
          type: 'string',
          enum: CELL_IDS,
          description: 'Board position to play, such as center, top-left, or bottom-right.',
        },
      },
      required: ['cell'],
    },
  },
  {
    name: 'get_move_hint',
    description:
      'Return the strongest available tic-tac-toe move for the current playable turn without changing the board.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  // Chess WebMCP tools
  {
    name: 'get_chess_state',
    description:
      'Read the live chess match state, including the board, turn, current mode, score, and pending promotion state.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'configure_chess_match',
    description:
      'Set the chess mode, human color, and engine difficulty. Leave agentColor omitted when an external MCP agent plays moves manually in pvp mode (setting agentColor enables built-in WASM auto-play).',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['pvp', 'vs-computer'],
          description: 'Choose pvp for human vs external MCP agent (or two local players) or vs-computer to play against the built-in Rust engine.',
        },
        humanColor: {
          type: 'string',
          enum: ['white', 'black'],
          description: 'Choose the human side.',
        },
        agentColor: {
          type: 'string',
          enum: ['white', 'black'],
          description: 'Optional: triggers built-in local WASM auto-play for white or black in pvp mode. Omit when controlling moves externally via MCP.',
        },
        engineLevel: {
          type: 'number',
          enum: [1, 2, 3, 4, 5],
          description: 'Engine difficulty from 1 (Beginner) to 5 (Expert).',
        },
        timeControl: {
          type: 'string',
          enum: CHESS_TIME_CONTROLS,
          description:
            'Optional chess clock preset with initial time + Fischer increment (e.g. "1+0", "3+2", "5+0", "10+0", "15+10", or "unlimited").',
        },
      },
      required: ['mode', 'humanColor', 'engineLevel'],
    },
  },
  {
    name: 'get_legal_moves',
    description:
      'List every legal destination for the piece on a given square in the current chess position.',
    inputSchema: {
      type: 'object',
      properties: {
        fromSquare: {
          type: 'string',
          enum: CHESS_SQUARES,
          description: 'Starting square of the piece, such as e2 or g1.',
        },
      },
      required: ['fromSquare'],
    },
  },
  {
    name: 'play_chess_move',
    description:
      'Play a legal chess move immediately, using explicit from and to squares. Provide promotion when a pawn promotes.',
    inputSchema: {
      type: 'object',
      properties: {
        fromSquare: {
          type: 'string',
          enum: CHESS_SQUARES,
          description: 'Starting square of the move, such as e2.',
        },
        toSquare: {
          type: 'string',
          enum: CHESS_SQUARES,
          description: 'Destination square of the move, such as e4.',
        },
        promotion: {
          type: 'string',
          enum: PROMOTION_INPUTS,
          description: 'Required only when the move promotes a pawn. Choose queen, rook, bishop, or knight.',
        },
      },
      required: ['fromSquare', 'toSquare'],
    },
  },
  {
    name: 'get_chess_hint',
    description:
      'Return the strongest available chess move for the current playable turn without changing the board.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'clear_chess_board',
    description: 'Reset the current chess round to the standard opening position and keep the score.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'reset_chess_score',
    description: 'Reset the chess round and clear White wins, Black wins, and draws.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

const ALLOWED_TOOL_NAMES = new Set(BRIDGE_TOOLS.map((tool) => tool.name));
const SUPPORTED_MCP_VERSIONS = new Set(['2025-06-18', '2025-03-26', '2024-11-05']);

export function timingSafeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeAllowedOrigin(rawOrigin) {
  if (typeof rawOrigin !== 'string' || rawOrigin.trim().length === 0) {
    return null;
  }
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
      // Normalize strictly to scheme + host + optional port
    }
    const isLoopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol === 'https:') {
      return parsed.origin;
    }
    if (parsed.protocol === 'http:' && isLoopback) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

function isLoopbackAddress(remoteAddress) {
  return remoteAddress === '127.0.0.1' || remoteAddress === '::ffff:127.0.0.1';
}

function isValidLocalHostHeader(hostHeader, port) {
  if (typeof hostHeader !== 'string') {
    return false;
  }
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${port}` || normalized === `localhost:${port}`;
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function encodeWsFrame(opcode, payloadBuffer) {
  const length = payloadBuffer.length;
  let header;

  if (length < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = length;
  } else if (length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }

  return Buffer.concat([header, payloadBuffer]);
}

function encodeWsText(text) {
  return encodeWsFrame(0x01, Buffer.from(text, 'utf8'));
}

function encodeWsClose(code = 1000, reason = '') {
  const reasonBuf = Buffer.from(reason.slice(0, 120), 'utf8');
  const payload = Buffer.alloc(2 + reasonBuf.length);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  return encodeWsFrame(0x08, payload);
}

class WsConnection {
  constructor(socket, { onMessage, onClose }) {
    this.socket = socket;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentBytes = 0;
    this.closed = false;

    socket.on('data', (chunk) => this.#handleData(chunk));
    socket.on('close', () => this.#emitClose());
    socket.on('end', () => this.#emitClose());
    socket.on('error', () => this.#emitClose());
  }

  sendJson(payload) {
    if (this.closed || this.socket.destroyed) {
      return;
    }
    this.socket.write(encodeWsText(JSON.stringify(payload)));
  }

  close(code = 1000, reason = '') {
    if (this.closed) {
      return;
    }
    this.closed = true;
    try {
      if (!this.socket.destroyed) {
        this.socket.end(encodeWsClose(code, reason));
      }
    } catch {
      this.socket.destroy();
    }
    this.#emitClose();
  }

  #emitClose() {
    if (this._closeEmitted) {
      return;
    }
    this._closeEmitted = true;
    this.closed = true;
    this.onClose?.();
  }

  #handleData(chunk) {
    if (this.closed) {
      return;
    }

    if (this.buffer.length + chunk.length > MAX_WS_FRAME_BYTES * 2) {
      this.close(1009, 'Frame buffer exceeded limit');
      this.socket.destroy();
      return;
    }

    this.buffer = Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const firstByte = this.buffer[0];
      const secondByte = this.buffer[1];
      const isFinal = Boolean(firstByte & 0x80);
      const rsv = firstByte & 0x70;
      const opcode = firstByte & 0x0f;
      const isMasked = Boolean(secondByte & 0x80);
      let payloadLength = secondByte & 0x7f;
      let offset = 2;

      if (rsv !== 0) {
        this.close(1002, 'RSV bits not supported');
        this.socket.destroy();
        return;
      }

      // RFC 6455 Section 5.1: Client-to-server frames MUST be masked
      if (!isMasked) {
        this.close(1002, 'Client frames must be masked');
        this.socket.destroy();
        return;
      }

      if (payloadLength === 126) {
        if (this.buffer.length < 4) {
          return;
        }
        payloadLength = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLength === 127) {
        if (this.buffer.length < 10) {
          return;
        }
        const bigLength = this.buffer.readBigUInt64BE(2);
        if (bigLength > BigInt(MAX_WS_FRAME_BYTES)) {
          this.close(1009, 'Frame payload too large');
          this.socket.destroy();
          return;
        }
        payloadLength = Number(bigLength);
        offset = 10;
      }

      if (payloadLength > MAX_WS_FRAME_BYTES) {
        this.close(1009, 'Frame payload too large');
        this.socket.destroy();
        return;
      }

      const totalFrameBytes = offset + 4 + payloadLength;
      if (this.buffer.length < totalFrameBytes) {
        return;
      }

      const maskKey = this.buffer.subarray(offset, offset + 4);
      const maskedPayload = this.buffer.subarray(offset + 4, totalFrameBytes);
      const payload = Buffer.alloc(payloadLength);
      for (let i = 0; i < payloadLength; i += 1) {
        payload[i] = maskedPayload[i] ^ maskKey[i & 3];
      }

      this.buffer = this.buffer.subarray(totalFrameBytes);

      if (opcode === 0x08) {
        // Close frame
        this.close(1000, 'Normal closure');
        return;
      }

      if (opcode === 0x09) {
        // Ping -> Pong
        if (!this.closed && !this.socket.destroyed) {
          this.socket.write(encodeWsFrame(0x0a, payload.subarray(0, 125)));
        }
        continue;
      }

      if (opcode === 0x0a) {
        // Pong
        continue;
      }

      if (opcode === 0x01 || opcode === 0x00) {
        if (opcode === 0x01 && this.fragments.length > 0) {
          this.close(1002, 'Unexpected new text frame during fragmentation');
          return;
        }
        if (opcode === 0x00 && this.fragments.length === 0) {
          this.close(1002, 'Unexpected continuation frame');
          return;
        }

        this.fragmentBytes += payload.length;
        if (this.fragmentBytes > MAX_WS_MESSAGE_BYTES) {
          this.close(1009, 'Message exceeds size limit');
          return;
        }
        this.fragments.push(payload);

        if (isFinal) {
          const fullPayload = Buffer.concat(this.fragments);
          this.fragments = [];
          this.fragmentBytes = 0;
          this.onMessage?.(fullPayload.toString('utf8'));
        }
        continue;
      }

      this.close(1003, 'Unsupported frame opcode');
      return;
    }
  }
}

export function createWebMcpBridgeServer(options = {}) {
  const requestedPort = options.port ?? DEFAULT_PORT;
  const pairingToken = options.pairingToken ?? crypto.randomBytes(24).toString('hex');
  const ipcSecret = options.ipcSecret ?? crypto.randomBytes(24).toString('hex');
  const authTimeoutMs = options.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;
  const toolTimeoutMs = options.toolTimeoutMs ?? DEFAULT_TOOL_TIMEOUT_MS;
  const log = options.log ?? ((msg) => process.stderr.write(`${msg}\n`));

  const allowedOrigins = new Set(DEFAULT_LOCAL_ORIGINS);
  for (const extra of options.allowedOrigins ?? []) {
    const normalized = normalizeAllowedOrigin(extra);
    if (normalized) {
      allowedOrigins.add(normalized);
    }
  }

  let boundPort = requestedPort;
  let activeSession = null;
  let authFailures = [];
  const pendingCalls = new Map();

  function pruneAuthFailures() {
    const cutoff = Date.now() - AUTH_FAILURE_WINDOW_MS;
    authFailures = authFailures.filter((ts) => ts >= cutoff);
  }

  function isRateLimited() {
    pruneAuthFailures();
    return authFailures.length >= MAX_AUTH_FAILURES_PER_WINDOW;
  }

  function recordAuthFailure() {
    pruneAuthFailures();
    authFailures.push(Date.now());
  }

  function getStatusSummary() {
    return {
      ok: true,
      bridgeListeningOn: `127.0.0.1:${boundPort}`,
      loopbackOnly: true,
      browserConnected: Boolean(activeSession),
      session: activeSession
        ? {
            sessionId: activeSession.sessionId,
            origin: activeSession.origin,
            currentPath: activeSession.currentPath,
            connectedAt: activeSession.connectedAt,
            registeredTools: activeSession.registeredTools,
          }
        : null,
      allowedOrigins: [...allowedOrigins],
      instructions: activeSession
        ? `Paired with browser tab at ${activeSession.origin}${activeSession.currentPath}.`
        : 'Open the game in your browser, click "Local MCP", and connect using the local pairing token printed by `npm run mcp:bridge` or `npm run mcp:token`.',
    };
  }

  function rejectPendingCalls(reason) {
    for (const [requestId, entry] of pendingCalls.entries()) {
      clearTimeout(entry.timer);
      pendingCalls.delete(requestId);
      entry.resolve({
        ok: false,
        code: 'browser-disconnected',
        message: reason,
      });
    }
  }

  async function callBrowserTool(name, args = {}) {
    if (!ALLOWED_TOOL_NAMES.has(name)) {
      return {
        ok: false,
        code: 'tool-not-allowed',
        message: `Tool "${name}" is not in the localhost WebMCP bridge allowlist.`,
      };
    }

    if (!isPlainObject(args)) {
      return {
        ok: false,
        code: 'invalid-arguments',
        message: 'Tool arguments must be a JSON object.',
      };
    }

    if (name === 'get_bridge_status') {
      return getStatusSummary();
    }

    if (!activeSession || activeSession.ws.closed) {
      return {
        ok: false,
        code: 'browser-not-connected',
        message:
          'No browser tab is currently paired with the local WebMCP bridge. Open the game, click "Local MCP", and paste the pairing token from `npm run mcp:bridge` (or `npm run mcp:token`).',
        bridgeStatus: getStatusSummary(),
      };
    }

    const requestId = crypto.randomUUID();

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingCalls.delete(requestId);
        resolve({
          ok: false,
          code: 'tool-timeout',
          message: `Timed out after ${toolTimeoutMs}ms waiting for browser tab response to "${name}".`,
        });
      }, toolTimeoutMs);

      pendingCalls.set(requestId, { resolve, timer });
      activeSession.ws.sendJson({
        type: 'call_tool',
        requestId,
        name,
        arguments: args,
      });
    });
  }

  async function handleMcpJsonRpcMessage(message) {
    if (!isPlainObject(message) || message.jsonrpc !== '2.0') {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request.' },
      };
    }

    const { id, method, params } = message;
    const isNotification = id === undefined;

    if (typeof method !== 'string') {
      if (isNotification) {
        return null;
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32600, message: 'Missing method name.' },
      };
    }

    if (isNotification) {
      // e.g. notifications/initialized, notifications/cancelled
      return null;
    }

    if (method === 'initialize') {
      const requestedVersion = params?.protocolVersion;
      const negotiatedVersion = SUPPORTED_MCP_VERSIONS.has(requestedVersion)
        ? requestedVersion
        : '2025-03-26';

      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: negotiatedVersion,
          capabilities: {
            tools: {
              listChanged: false,
            },
          },
          serverInfo: {
            name: 'cardboard-games-webmcp-bridge',
            version: '1.0.0',
          },
        },
      };
    }

    if (method === 'ping') {
      return {
        jsonrpc: '2.0',
        id,
        result: {},
      };
    }

    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: BRIDGE_TOOLS,
        },
      };
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments ?? {};

      if (typeof toolName !== 'string' || !ALLOWED_TOOL_NAMES.has(toolName)) {
        return {
          jsonrpc: '2.0',
          id,
          error: {
            code: -32602,
            message: `Unknown or disallowed tool: "${String(toolName)}".`,
          },
        };
      }

      const resultPayload = await callBrowserTool(toolName, toolArgs);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(resultPayload, null, 2),
            },
          ],
          isError: resultPayload?.ok === false,
        },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32601,
        message: `Method not found: ${method}`,
      },
    };
  }

  function readJsonBody(req, res) {
    return new Promise((resolve) => {
      const chunks = [];
      let total = 0;

      req.on('data', (chunk) => {
        total += chunk.length;
        if (total > MAX_HTTP_BODY_BYTES) {
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Payload too large' }));
          req.destroy();
          resolve(null);
          return;
        }
        chunks.push(chunk);
      });

      req.on('end', () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          resolve(parsed);
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Malformed JSON body' }));
          resolve(null);
        }
      });

      req.on('error', () => resolve(null));
    });
  }

  const server = http.createServer(async (req, res) => {
    // 1. Strict Loopback & DNS-Rebinding checks
    if (!isLoopbackAddress(req.socket.remoteAddress)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Loopback access only' }));
      return;
    }

    if (!isValidLocalHostHeader(req.headers.host, boundPort)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid Host header (DNS rebinding protection)' }));
      return;
    }

    // 2. Block all browser-initiated HTTP/fetch requests (CSRF defense).
    // Browser tabs ONLY talk via authenticated WebSocket upgrade on /ws.
    if (req.headers.origin || req.headers['sec-fetch-site']) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Browser HTTP requests are forbidden on IPC endpoints' }));
      return;
    }

    // 3. Require local IPC secret on all HTTP routes
    const providedSecret = req.headers['x-mcp-ipc-secret'];
    if (typeof providedSecret !== 'string' || !timingSafeEqualStrings(providedSecret, ipcSecret)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing or invalid local IPC secret' }));
      return;
    }

    const url = new URL(req.url ?? '/', `http://127.0.0.1:${boundPort}`);

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(getStatusSummary()));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/admin/allow-origin') {
      const body = await readJsonBody(req, res);
      if (!body) {
        return;
      }
      const added = [];
      for (const candidate of Array.isArray(body.origins) ? body.origins : []) {
        const normalized = normalizeAllowedOrigin(candidate);
        if (normalized) {
          allowedOrigins.add(normalized);
          added.push(normalized);
        }
      }
      if (added.length > 0) {
        log(`[SECURITY] Added allowed origin(s): ${added.join(', ')}`);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, allowedOrigins: [...allowedOrigins] }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/mcp') {
      const contentType = req.headers['content-type'] ?? '';
      if (!contentType.toLowerCase().includes('application/json')) {
        res.writeHead(415, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Content-Type must be application/json' }));
        return;
      }

      const body = await readJsonBody(req, res);
      if (!body) {
        return;
      }

      const response = await handleMcpJsonRpcMessage(body);
      if (response === null) {
        res.writeHead(202);
        res.end();
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(response));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.on('upgrade', (req, socket) => {
    const rejectUpgrade = (statusCode, statusText, reason) => {
      try {
        socket.write(
          `HTTP/1.1 ${statusCode} ${statusText}\r\n` +
            'Content-Type: text/plain; charset=utf-8\r\n' +
            'Connection: close\r\n' +
            `Content-Length: ${Buffer.byteLength(reason)}\r\n\r\n` +
            reason,
        );
      } finally {
        socket.destroy();
      }
    };

    if (!isLoopbackAddress(socket.remoteAddress)) {
      rejectUpgrade(403, 'Forbidden', 'Loopback connections only.');
      return;
    }

    if (!isValidLocalHostHeader(req.headers.host, boundPort)) {
      log(`[SECURITY] Blocked WebSocket upgrade with invalid Host header: ${String(req.headers.host)}`);
      rejectUpgrade(403, 'Forbidden', 'Invalid Host header.');
      return;
    }

    let pathname = '/';
    try {
      pathname = new URL(req.url ?? '/', `http://127.0.0.1:${boundPort}`).pathname;
    } catch {
      rejectUpgrade(400, 'Bad Request', 'Malformed URL.');
      return;
    }

    if (pathname !== '/ws') {
      rejectUpgrade(404, 'Not Found', 'Unknown WebSocket endpoint.');
      return;
    }

    if (isRateLimited()) {
      log('[SECURITY] Rate-limited WebSocket upgrade after repeated failed token attempts.');
      rejectUpgrade(429, 'Too Many Requests', 'Too many failed pairing attempts. Wait 60 seconds.');
      return;
    }

    const rawOrigin = req.headers.origin;
    const normalizedOrigin = normalizeAllowedOrigin(rawOrigin);
    if (!normalizedOrigin || !allowedOrigins.has(normalizedOrigin)) {
      log(
        `[SECURITY] Blocked WebSocket upgrade from untrusted Origin: "${String(rawOrigin ?? 'missing')}". ` +
          `To allow a trusted Vercel HTTPS deployment, start the bridge with: npm run mcp:bridge -- --allow-origin ${String(rawOrigin ?? 'https://your-app.vercel.app')}`,
      );
      rejectUpgrade(403, 'Forbidden', 'Origin is not in the local WebMCP bridge allowlist.');
      return;
    }

    const upgradeHeader = String(req.headers.upgrade ?? '').toLowerCase();
    const wsKey = req.headers['sec-websocket-key'];
    const wsVersion = req.headers['sec-websocket-version'];

    if (upgradeHeader !== 'websocket' || typeof wsKey !== 'string' || wsVersion !== '13') {
      rejectUpgrade(400, 'Bad Request', 'Invalid WebSocket upgrade headers.');
      return;
    }

    const acceptKey = crypto.createHash('sha1').update(wsKey + WS_GUID).digest('base64');

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`,
    );

    let isAuthenticated = false;
    const sessionId = crypto.randomUUID();

    const ws = new WsConnection(socket, {
      onMessage: (rawText) => {
        let msg;
        try {
          msg = JSON.parse(rawText);
        } catch {
          ws.close(1003, 'Invalid JSON payload');
          return;
        }

        if (!isPlainObject(msg) || typeof msg.type !== 'string') {
          ws.close(1003, 'Invalid message envelope');
          return;
        }

        if (!isAuthenticated) {
          if (msg.type !== 'auth' || typeof msg.token !== 'string') {
            recordAuthFailure();
            ws.sendJson({ type: 'auth_error', code: 'missing-token', message: 'Authentication required.' });
            ws.close(4001, 'Authentication required');
            return;
          }

          if (!timingSafeEqualStrings(msg.token.trim(), pairingToken)) {
            recordAuthFailure();
            log(`[SECURITY] Rejected invalid pairing token from ${normalizedOrigin}.`);
            ws.sendJson({ type: 'auth_error', code: 'invalid-token', message: 'Invalid pairing token.' });
            ws.close(4001, 'Invalid pairing token');
            return;
          }

          clearTimeout(authTimer);
          isAuthenticated = true;
          authFailures = [];

          if (activeSession && activeSession.ws !== ws) {
            const previous = activeSession;
            activeSession = null;
            rejectPendingCalls('Active browser tab was replaced by a newly paired tab.');
            previous.ws.close(4000, 'Replaced by newer paired tab');
          }

          const registeredTools = Array.isArray(msg.tools)
            ? msg.tools.filter((name) => typeof name === 'string' && ALLOWED_TOOL_NAMES.has(name))
            : [];

          activeSession = {
            sessionId,
            ws,
            origin: normalizedOrigin,
            currentPath: typeof msg.currentPath === 'string' ? msg.currentPath.slice(0, 64) : '/',
            connectedAt: new Date().toISOString(),
            registeredTools,
          };

          log(`[PAIRED] Browser tab authenticated (${normalizedOrigin}${activeSession.currentPath}) [session=${sessionId.slice(0, 8)}]`);
          ws.sendJson({
            type: 'auth_ok',
            sessionId,
            port: boundPort,
            origin: normalizedOrigin,
          });
          return;
        }

        if (msg.type === 'sync_state') {
          if (activeSession && activeSession.ws === ws) {
            if (typeof msg.currentPath === 'string') {
              activeSession.currentPath = msg.currentPath.slice(0, 64);
            }
            if (Array.isArray(msg.tools)) {
              activeSession.registeredTools = msg.tools.filter(
                (name) => typeof name === 'string' && ALLOWED_TOOL_NAMES.has(name),
              );
            }
          }
          return;
        }

        if (msg.type === 'tool_result' && typeof msg.requestId === 'string') {
          const pending = pendingCalls.get(msg.requestId);
          if (!pending) {
            return;
          }
          clearTimeout(pending.timer);
          pendingCalls.delete(msg.requestId);
          pending.resolve(isPlainObject(msg.result) ? msg.result : { ok: true, data: msg.result });
        }
      },
      onClose: () => {
        clearTimeout(authTimer);
        if (activeSession && activeSession.ws === ws) {
          log(`[DISCONNECTED] Browser tab disconnected (${normalizedOrigin}).`);
          activeSession = null;
          rejectPendingCalls('Browser tab disconnected from the local WebMCP bridge.');
        }
      },
    });

    const authTimer = setTimeout(() => {
      if (!isAuthenticated) {
        recordAuthFailure();
        ws.sendJson({ type: 'auth_error', code: 'auth-timeout', message: 'Authentication timed out.' });
        ws.close(4001, 'Authentication timeout');
      }
    }, authTimeoutMs);
  });

  return {
    server,
    get port() {
      return boundPort;
    },
    pairingToken,
    ipcSecret,
    get allowedOrigins() {
      return [...allowedOrigins];
    },
    handleMcpJsonRpcMessage,
    callBrowserTool,
    getStatusSummary,
    async start() {
      await new Promise((resolve, reject) => {
        const onError = (err) => {
          server.off('listening', onListening);
          reject(err);
        };
        const onListening = () => {
          server.off('error', onError);
          const addr = server.address();
          if (addr && typeof addr === 'object') {
            boundPort = addr.port;
          }
          resolve();
        };
        server.once('error', onError);
        server.once('listening', onListening);
        // CRITICAL SECURITY INVARIANT: Bind strictly to IPv4 loopback 127.0.0.1
        server.listen(requestedPort, '127.0.0.1');
      });
      return boundPort;
    },
    async stop() {
      rejectPendingCalls('Local WebMCP bridge server stopped.');
      if (activeSession) {
        activeSession.ws.close(1001, 'Bridge shutting down');
        activeSession = null;
      }
      if (server.listening) {
        await new Promise((resolve) => server.close(() => resolve()));
      }
    },
  };
}

function parseCliArgs(argv) {
  const result = {
    stdio: false,
    printToken: false,
    port: Number(process.env.WEBMCP_BRIDGE_PORT || DEFAULT_PORT),
    allowedOrigins: [],
  };

  if (process.env.WEBMCP_ALLOWED_ORIGINS) {
    for (const item of process.env.WEBMCP_ALLOWED_ORIGINS.split(',')) {
      if (item.trim()) {
        result.allowedOrigins.push(item.trim());
      }
    }
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--stdio') {
      result.stdio = true;
    } else if (arg === '--print-token') {
      result.printToken = true;
    } else if (arg === '--port' && argv[i + 1]) {
      result.port = Number(argv[i + 1]);
      i += 1;
    } else if (arg === '--allow-origin' && argv[i + 1]) {
      result.allowedOrigins.push(argv[i + 1]);
      i += 1;
    }
  }

  if (!Number.isInteger(result.port) || result.port < 1024 || result.port > 65535) {
    throw new Error(`Invalid port "${result.port}". Must be an integer between 1024 and 65535.`);
  }

  return result;
}

function readSessionFile() {
  try {
    const raw = fs.readFileSync(SESSION_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (
      isPlainObject(parsed) &&
      typeof parsed.port === 'number' &&
      typeof parsed.pairingToken === 'string' &&
      typeof parsed.ipcSecret === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionFile(data) {
  fs.writeFileSync(SESSION_FILE_PATH, JSON.stringify(data, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function removeSessionFileIfOwned(pid) {
  const current = readSessionFile();
  if (current && current.pid === pid) {
    try {
      fs.unlinkSync(SESSION_FILE_PATH);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function ipcRequest({ port, ipcSecret, method, pathname, body }) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: pathname,
        method,
        headers: {
          Host: `127.0.0.1:${port}`,
          'x-mcp-ipc-secret': ipcSecret,
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': payload.length,
              }
            : {}),
        },
        timeout: 3000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode === 202) {
            resolve({ statusCode: 202, json: null });
            return;
          }
          try {
            resolve({ statusCode: res.statusCode ?? 500, json: JSON.parse(text) });
          } catch {
            reject(new Error(`Invalid JSON from local bridge (${res.statusCode}): ${text}`));
          }
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('IPC request timed out'));
    });
    req.on('error', reject);

    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

async function probeExistingDaemon() {
  const session = readSessionFile();
  if (!session) {
    return null;
  }
  try {
    const response = await ipcRequest({
      port: session.port,
      ipcSecret: session.ipcSecret,
      method: 'GET',
      pathname: '/health',
    });
    if (response.statusCode === 200 && response.json?.ok) {
      return { session, health: response.json };
    }
    return null;
  } catch {
    return null;
  }
}

function printBanner({ port, pairingToken, allowedOrigins, attachedExisting = false }) {
  const lines = [
    '',
    '====================================================================',
    attachedExisting
      ? '  CARDBOARD GAMES - LOCALHOST WEBMCP BRIDGE (ATTACHED TO DAEMON)'
      : '  CARDBOARD GAMES - LOCALHOST WEBMCP BRIDGE (127.0.0.1 ONLY)',
    '====================================================================',
    `  WebSocket Endpoint : ws://127.0.0.1:${port}/ws`,
    `  Port               : ${port}`,
    `  Pairing Token      : ${pairingToken}`,
    '--------------------------------------------------------------------',
    '  Allowed Origins:',
    ...allowedOrigins.map((origin) => `    - ${origin}`),
    '--------------------------------------------------------------------',
    '  How to pair:',
    '  1. Open the game in your browser (localhost or allowed Vercel URL).',
    '  2. Click "Local MCP" in the top navigation bar.',
    '  3. Paste the Pairing Token above and click "Connect 127.0.0.1".',
    '====================================================================',
    '',
  ];
  process.stderr.write(lines.join('\n'));
}

function attachStdioLoop(dispatchMessage) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error' },
        })}\n`,
      );
      return;
    }

    try {
      const response = await dispatchMessage(parsed);
      if (response !== null && response !== undefined) {
        process.stdout.write(`${JSON.stringify(response)}\n`);
      }
    } catch (error) {
      if (parsed?.id !== undefined) {
        process.stdout.write(
          `${JSON.stringify({
            jsonrpc: '2.0',
            id: parsed.id,
            error: {
              code: -32603,
              message: error instanceof Error ? error.message : 'Internal bridge error',
            },
          })}\n`,
        );
      }
    }
  });

  return rl;
}

async function runCli() {
  const args = parseCliArgs(process.argv.slice(2));
  const existing = await probeExistingDaemon();

  if (args.printToken) {
    if (!existing) {
      process.stderr.write(
        'No active Localhost WebMCP Bridge session found. Start one with `npm run mcp:bridge`.\n',
      );
      process.exit(1);
    }
    printBanner({
      port: existing.session.port,
      pairingToken: existing.session.pairingToken,
      allowedOrigins: existing.health.allowedOrigins ?? existing.session.allowedOrigins ?? [],
      attachedExisting: true,
    });
    return;
  }

  if (args.stdio && existing) {
    // Proxy MCP stdio calls to the already-running 127.0.0.1 bridge daemon
    if (args.allowedOrigins.length > 0) {
      await ipcRequest({
        port: existing.session.port,
        ipcSecret: existing.session.ipcSecret,
        method: 'POST',
        pathname: '/admin/allow-origin',
        body: { origins: args.allowedOrigins },
      }).catch(() => {});
    }

    attachStdioLoop(async (jsonRpcMessage) => {
      const res = await ipcRequest({
        port: existing.session.port,
        ipcSecret: existing.session.ipcSecret,
        method: 'POST',
        pathname: '/mcp',
        body: jsonRpcMessage,
      });
      if (res.statusCode === 202) {
        return null;
      }
      return res.json;
    });
    return;
  }

  if (!args.stdio && existing) {
    // Antigravity already spawned the daemon in background --stdio mode!
    // Register any new --allow-origin flags and show the live Pairing Token to the user.
    let updatedOrigins = existing.health.allowedOrigins ?? [];
    if (args.allowedOrigins.length > 0) {
      const updateRes = await ipcRequest({
        port: existing.session.port,
        ipcSecret: existing.session.ipcSecret,
        method: 'POST',
        pathname: '/admin/allow-origin',
        body: { origins: args.allowedOrigins },
      });
      if (updateRes.statusCode === 200 && Array.isArray(updateRes.json?.allowedOrigins)) {
        updatedOrigins = updateRes.json.allowedOrigins;
      }
    }

    printBanner({
      port: existing.session.port,
      pairingToken: existing.session.pairingToken,
      allowedOrigins: updatedOrigins,
      attachedExisting: true,
    });

    let lastConnected = existing.health.browserConnected;
    let lastPath = existing.health.session?.currentPath ?? null;
    if (lastConnected) {
      process.stderr.write(
        `[STATUS] Currently paired with ${existing.health.session?.origin}${lastPath}\n`,
      );
    } else {
      process.stderr.write('[STATUS] Waiting for browser tab pairing (Ctrl+C to stop watching)...\n');
    }

    const pollTimer = setInterval(async () => {
      const latest = await probeExistingDaemon();
      if (!latest) {
        process.stderr.write('[STATUS] Background bridge daemon stopped.\n');
        clearInterval(pollTimer);
        process.exit(0);
      }
      const nowConnected = latest.health.browserConnected;
      const nowPath = latest.health.session?.currentPath ?? null;
      if (nowConnected !== lastConnected || nowPath !== lastPath) {
        lastConnected = nowConnected;
        lastPath = nowPath;
        if (nowConnected) {
          process.stderr.write(
            `[PAIRED] Browser connected at ${latest.health.session?.origin}${nowPath}\n`,
          );
        } else {
          process.stderr.write('[DISCONNECTED] Browser tab disconnected.\n');
        }
      }
    }, 1500);

    process.on('SIGINT', () => {
      clearInterval(pollTimer);
      process.exit(0);
    });
    return;
  }

  // Start primary 127.0.0.1 daemon
  const bridge = createWebMcpBridgeServer({
    port: args.port,
    pairingToken: process.env.WEBMCP_BRIDGE_TOKEN || undefined,
    allowedOrigins: args.allowedOrigins,
  });

  const actualPort = await bridge.start();
  writeSessionFile({
    pid: process.pid,
    port: actualPort,
    pairingToken: bridge.pairingToken,
    ipcSecret: bridge.ipcSecret,
    allowedOrigins: bridge.allowedOrigins,
    startedAt: new Date().toISOString(),
  });

  const cleanup = async () => {
    removeSessionFileIfOwned(process.pid);
    await bridge.stop();
  };

  process.on('exit', () => removeSessionFileIfOwned(process.pid));
  process.on('SIGINT', async () => {
    await cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await cleanup();
    process.exit(0);
  });

  if (args.stdio) {
    const rl = attachStdioLoop((msg) => bridge.handleMcpJsonRpcMessage(msg));
    rl.on('close', async () => {
      await cleanup();
      process.exit(0);
    });
  } else {
    printBanner({
      port: actualPort,
      pairingToken: bridge.pairingToken,
      allowedOrigins: bridge.allowedOrigins,
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch((error) => {
    process.stderr.write(
      `[ERROR] Failed to start Localhost WebMCP Bridge: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  });
}
