import { describe, expect, it } from 'vitest';
import { buildLoopbackWsUrl, validateLocalBridgeInput } from './localWebMcpBridge';

describe('localWebMcpBridge client validation', () => {
  it('locks frontend WebSocket URL strictly to 127.0.0.1 and validates port & token', () => {
    expect(buildLoopbackWsUrl(4318)).toBe('ws://127.0.0.1:4318/ws');

    expect(validateLocalBridgeInput({ port: 80, token: 'a'.repeat(32) }).ok).toBe(false);
    expect(validateLocalBridgeInput({ port: 70000, token: 'a'.repeat(32) }).ok).toBe(false);
    expect(validateLocalBridgeInput({ port: 4318, token: 'short' }).ok).toBe(false);
    expect(validateLocalBridgeInput({ port: 4318, token: 'bad token spaces!!' }).ok).toBe(false);

    const valid = validateLocalBridgeInput({ port: 4318, token: '0123456789abcdef0123456789abcdef' });
    expect(valid).toEqual({
      ok: true,
      port: 4318,
      token: '0123456789abcdef0123456789abcdef',
      endpointUrl: 'ws://127.0.0.1:4318/ws',
    });
  });
});
