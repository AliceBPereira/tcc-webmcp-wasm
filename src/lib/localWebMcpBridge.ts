import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export const DEFAULT_LOCAL_BRIDGE_PORT = 4318;
const MIN_LOCAL_PORT = 1024;
const MAX_LOCAL_PORT = 65535;
const MIN_TOKEN_LENGTH = 16;
const MAX_INCOMING_MESSAGE_LENGTH = 128 * 1024;

const TIC_TAC_TOE_TOOLS = new Set([
  'get_game_state',
  'configure_match',
  'clear_board',
  'reset_score',
  'play_move',
  'get_move_hint',
]);

const CHESS_TOOLS = new Set([
  'get_chess_state',
  'configure_chess_match',
  'get_legal_moves',
  'play_chess_move',
  'get_chess_hint',
  'clear_chess_board',
  'reset_chess_score',
]);

export type BridgeConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type BridgeToolActivity = {
  toolName: string;
  timestamp: string;
  ok: boolean;
};

export type LocalWebMcpBridgeSnapshot = {
  status: BridgeConnectionStatus;
  port: number;
  endpointUrl: string;
  sessionId: string | null;
  connectedAt: string | null;
  errorMessage: string | null;
  lastToolCall: BridgeToolActivity | null;
  registeredToolNames: string[];
  currentPath: string;
};

type NavigateHandler = (targetPath: '/' | '/chess') => void;

const registeredTools = new Map<string, ModelContextTool<Record<string, unknown>>>();
const listeners = new Set<() => void>();

let activeSocket: WebSocket | null = null;
let navigateHandler: NavigateHandler | null = null;
let snapshot: LocalWebMcpBridgeSnapshot = {
  status: 'disconnected',
  port: DEFAULT_LOCAL_BRIDGE_PORT,
  endpointUrl: buildLoopbackWsUrl(DEFAULT_LOCAL_BRIDGE_PORT),
  sessionId: null,
  connectedAt: null,
  errorMessage: null,
  lastToolCall: null,
  registeredToolNames: ['get_active_game', 'switch_active_game'],
  currentPath: typeof window !== 'undefined' ? window.location.pathname : '/',
};

export function buildLoopbackWsUrl(port: number): string {
  // SECURITY INVARIANT: Host is strictly hardcoded to IPv4 loopback (127.0.0.1).
  // Arbitrary remote hosts or external URLs can never be injected.
  return `ws://127.0.0.1:${port}/ws`;
}

export function validateLocalBridgeInput(input: { port: number; token: string }):
  | { ok: true; port: number; token: string; endpointUrl: string }
  | { ok: false; message: string } {
  const numericPort = Number(input.port);
  if (!Number.isInteger(numericPort) || numericPort < MIN_LOCAL_PORT || numericPort > MAX_LOCAL_PORT) {
    return {
      ok: false,
      message: `Port must be an integer between ${MIN_LOCAL_PORT} and ${MAX_LOCAL_PORT}.`,
    };
  }

  const trimmedToken = input.token.trim();
  if (trimmedToken.length < MIN_TOKEN_LENGTH) {
    return {
      ok: false,
      message: 'Paste the full cryptographic pairing token printed by your local MCP bridge.',
    };
  }

  if (!/^[A-Za-z0-9_-]+$/.test(trimmedToken)) {
    return {
      ok: false,
      message: 'Pairing token contains invalid characters.',
    };
  }

  return {
    ok: true,
    port: numericPort,
    token: trimmedToken,
    endpointUrl: buildLoopbackWsUrl(numericPort),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getAllExposedToolNames(): string[] {
  const names = new Set<string>(['get_active_game', 'switch_active_game']);
  for (const name of registeredTools.keys()) {
    names.add(name);
  }
  return [...names];
}

function emitChange(patch: Partial<LocalWebMcpBridgeSnapshot>) {
  snapshot = {
    ...snapshot,
    ...patch,
    registeredToolNames: getAllExposedToolNames(),
  };
  for (const listener of listeners) {
    listener();
  }
}

function sendSyncStateIfConnected() {
  if (activeSocket && activeSocket.readyState === WebSocket.OPEN && snapshot.status === 'connected') {
    activeSocket.send(
      JSON.stringify({
        type: 'sync_state',
        currentPath: snapshot.currentPath,
        tools: getAllExposedToolNames(),
      }),
    );
  }
}

export function registerLocalBridgeTool<TInput extends Record<string, unknown>>(
  tool: ModelContextTool<TInput>,
  options?: { signal?: AbortSignal },
) {
  const normalizedTool = tool as unknown as ModelContextTool<Record<string, unknown>>;
  registeredTools.set(tool.name, normalizedTool);
  emitChange({});
  sendSyncStateIfConnected();

  if (options?.signal) {
    const onAbort = () => {
      if (registeredTools.get(tool.name) === normalizedTool) {
        registeredTools.delete(tool.name);
        emitChange({});
        sendSyncStateIfConnected();
      }
    };
    if (options.signal.aborted) {
      onAbort();
    } else {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }
  }
}

export function syncLocalBridgeRoute(currentPath: string, onNavigate: NavigateHandler | null) {
  navigateHandler = onNavigate;
  if (snapshot.currentPath !== currentPath) {
    emitChange({ currentPath });
    sendSyncStateIfConnected();
  }
}

async function executeLocalBridgeTool(
  toolName: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (toolName === 'get_active_game') {
    const activeGame =
      snapshot.currentPath === '/chess'
        ? 'chess'
        : snapshot.currentPath === '/'
          ? 'tic-tac-toe'
          : 'slides';

    return {
      ok: true,
      activeGame,
      currentPath: snapshot.currentPath,
      origin: typeof window !== 'undefined' ? window.location.origin : 'unknown',
      registeredTools: getAllExposedToolNames(),
    };
  }

  if (toolName === 'switch_active_game') {
    const targetGame = args.game;
    if (targetGame !== 'tic-tac-toe' && targetGame !== 'chess') {
      return {
        ok: false,
        code: 'invalid-game',
        message: 'Invalid game. Choose either "tic-tac-toe" or "chess".',
      };
    }

    if (!navigateHandler) {
      return {
        ok: false,
        code: 'router-unavailable',
        message: 'Navigation handler is not ready yet.',
      };
    }

    const targetPath = targetGame === 'chess' ? '/chess' : '/';
    flushSync(() => {
      navigateHandler?.(targetPath);
    });
    emitChange({ currentPath: targetPath });
    sendSyncStateIfConnected();

    const stateToolName = targetGame === 'chess' ? 'get_chess_state' : 'get_game_state';
    const stateTool = registeredTools.get(stateToolName);
    const stateResult = stateTool ? await stateTool.execute({}) : null;

    return {
      ok: true,
      message: `Switched active browser tab to ${targetGame} (${targetPath}).`,
      activeGame: targetGame,
      currentPath: targetPath,
      ...(isPlainObject(stateResult) ? { gameState: stateResult.gameState ?? null } : {}),
    };
  }

  if (TIC_TAC_TOE_TOOLS.has(toolName) && snapshot.currentPath !== '/') {
    return {
      ok: false,
      code: 'wrong-game-route',
      activeRoute: snapshot.currentPath,
      requiredRoute: '/',
      message: `The browser tab is currently on "${snapshot.currentPath}". Call switch_active_game with { "game": "tic-tac-toe" } first.`,
    };
  }

  if (CHESS_TOOLS.has(toolName) && snapshot.currentPath !== '/chess') {
    return {
      ok: false,
      code: 'wrong-game-route',
      activeRoute: snapshot.currentPath,
      requiredRoute: '/chess',
      message: `The browser tab is currently on "${snapshot.currentPath}". Call switch_active_game with { "game": "chess" } first.`,
    };
  }

  const tool = registeredTools.get(toolName);
  if (!tool) {
    return {
      ok: false,
      code: 'tool-unavailable',
      activeRoute: snapshot.currentPath,
      message: `Tool "${toolName}" is not currently mounted on route "${snapshot.currentPath}".`,
    };
  }

  try {
    const rawResult = await tool.execute(args);
    return isPlainObject(rawResult) ? rawResult : { ok: true, result: rawResult };
  } catch (error) {
    return {
      ok: false,
      code: 'tool-execution-error',
      message: error instanceof Error ? error.message : 'Unexpected error while running WebMCP tool.',
    };
  }
}

export function disconnectLocalBridge() {
  if (activeSocket) {
    const socketToClose = activeSocket;
    activeSocket = null;
    try {
      socketToClose.close(1000, 'User disconnected');
    } catch {
      // Ignore close errors
    }
  }

  emitChange({
    status: 'disconnected',
    sessionId: null,
    connectedAt: null,
    errorMessage: null,
  });
}

export function connectToLocalBridge(input: { port: number; token: string }): {
  ok: boolean;
  message?: string;
} {
  const validated = validateLocalBridgeInput(input);
  if (!validated.ok) {
    emitChange({
      status: 'error',
      errorMessage: validated.message,
    });
    return { ok: false, message: validated.message };
  }

  if (activeSocket) {
    const previous = activeSocket;
    activeSocket = null;
    try {
      previous.close(1000, 'Reconnecting');
    } catch {
      // Ignore
    }
  }

  emitChange({
    status: 'connecting',
    port: validated.port,
    endpointUrl: validated.endpointUrl,
    sessionId: null,
    connectedAt: null,
    errorMessage: null,
  });

  let ws: WebSocket;
  try {
    ws = new WebSocket(validated.endpointUrl);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Browser blocked opening the local WebSocket.';
    emitChange({
      status: 'error',
      errorMessage: message,
    });
    return { ok: false, message };
  }

  activeSocket = ws;
  let receivedExplicitAuthError = false;

  ws.addEventListener('open', () => {
    if (activeSocket !== ws) {
      return;
    }
    // SECURITY: Send pairing token in first post-open frame, NEVER in URL query parameters.
    ws.send(
      JSON.stringify({
        type: 'auth',
        token: validated.token,
        currentPath: snapshot.currentPath,
        tools: getAllExposedToolNames(),
      }),
    );
  });

  ws.addEventListener('message', async (event) => {
    if (activeSocket !== ws || typeof event.data !== 'string') {
      return;
    }

    if (event.data.length > MAX_INCOMING_MESSAGE_LENGTH) {
      disconnectLocalBridge();
      emitChange({
        status: 'error',
        errorMessage: 'Bridge sent an oversized message and was disconnected.',
      });
      return;
    }

    let message: unknown;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }

    if (!isPlainObject(message) || typeof message.type !== 'string') {
      return;
    }

    if (message.type === 'auth_ok') {
      emitChange({
        status: 'connected',
        sessionId: typeof message.sessionId === 'string' ? message.sessionId : null,
        connectedAt: new Date().toLocaleTimeString(),
        errorMessage: null,
      });
      return;
    }

    if (message.type === 'auth_error') {
      receivedExplicitAuthError = true;
      const errMsg =
        typeof message.message === 'string'
          ? message.message
          : 'Authentication rejected by local WebMCP bridge.';
      activeSocket = null;
      emitChange({
        status: 'error',
        sessionId: null,
        connectedAt: null,
        errorMessage: errMsg,
      });
      try {
        ws.close(1000, 'Auth failed');
      } catch {
        // Ignore
      }
      return;
    }

    if (
      snapshot.status === 'connected' &&
      message.type === 'call_tool' &&
      typeof message.requestId === 'string' &&
      typeof message.name === 'string'
    ) {
      const toolArgs = isPlainObject(message.arguments) ? message.arguments : {};
      const result = await executeLocalBridgeTool(message.name, toolArgs);

      emitChange({
        lastToolCall: {
          toolName: message.name,
          timestamp: new Date().toLocaleTimeString(),
          ok: result.ok !== false,
        },
      });

      if (activeSocket === ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'tool_result',
            requestId: message.requestId,
            result,
          }),
        );
      }
    }
  });

  ws.addEventListener('close', (event) => {
    if (activeSocket !== ws) {
      return;
    }
    activeSocket = null;

    if (receivedExplicitAuthError) {
      return;
    }

    if (event.code === 4001) {
      emitChange({
        status: 'error',
        sessionId: null,
        connectedAt: null,
        errorMessage: 'Invalid pairing token (rejected by 127.0.0.1 bridge).',
      });
      return;
    }

    if (event.code === 4000) {
      emitChange({
        status: 'disconnected',
        sessionId: null,
        connectedAt: null,
        errorMessage: 'Disconnected because another tab paired with the local bridge.',
      });
      return;
    }

    if (snapshot.status === 'connecting') {
      const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      const isHttpsRemote =
        typeof window !== 'undefined' &&
        window.location.protocol === 'https:' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1';

      emitChange({
        status: 'error',
        sessionId: null,
        connectedAt: null,
        errorMessage: isHttpsRemote
          ? `Could not connect to 127.0.0.1:${validated.port}. Ensure local bridge is running with --allow-origin ${currentOrigin} and allow Chrome's Local Network Access prompt.`
          : `Could not connect to 127.0.0.1:${validated.port}. Start the local bridge with "npm run mcp:bridge" first.`,
      });
      return;
    }

    emitChange({
      status: 'disconnected',
      sessionId: null,
      connectedAt: null,
    });
  });

  ws.addEventListener('error', () => {
    // Browser always fires 'close' right after 'error'; handled cleanly in 'close'.
  });

  return { ok: true };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

export function useLocalWebMcpBridgeState(): LocalWebMcpBridgeSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
