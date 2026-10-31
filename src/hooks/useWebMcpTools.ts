import { useEffect, useState } from 'react';
import { registerLocalBridgeTool } from '../lib/localWebMcpBridge';
import { CELL_IDS, indexToCellId } from '../lib/ticTacToe';
import type { ControllerResult, MatchSnapshot, MoveHint, TicTacToeController } from './useTicTacToeController';

type ToolResponse = {
  ok: boolean;
  message: string;
  code?: string;
  gameState: ReturnType<typeof serializeSnapshot> | null;
  [key: string]: unknown;
};

type WebMcpRegistry = {
  controller: TicTacToeController | null;
  isRegistered: boolean;
};

function getModelContext(): ModelContext | undefined {
  if (typeof document !== 'undefined' && 'modelContext' in document && document.modelContext) {
    return document.modelContext;
  }
  if (typeof navigator !== 'undefined' && 'modelContext' in navigator && navigator.modelContext) {
    return navigator.modelContext;
  }
  return undefined;
}

function isWebMcpSupported() {
  const context = getModelContext();
  return typeof context?.registerTool === 'function';
}

function getRegistry() {
  const globalScope = globalThis as typeof globalThis & {
    __ticTacToeWebMcpRegistry?: WebMcpRegistry;
  };

  if (!globalScope.__ticTacToeWebMcpRegistry) {
    globalScope.__ticTacToeWebMcpRegistry = {
      controller: null,
      isRegistered: false,
    };
  }

  return globalScope.__ticTacToeWebMcpRegistry;
}

function isValidMode(value: unknown): value is 'pvp' | 'vs-computer' {
  return value === 'pvp' || value === 'vs-computer';
}

function isValidPlayer(value: unknown): value is 'X' | 'O' {
  return value === 'X' || value === 'O';
}

function getCurrentSnapshot() {
  return getRegistry().controller?.getSnapshot() ?? null;
}

function serializeSnapshot(snapshot: MatchSnapshot) {
  return {
    mode: snapshot.matchSettings.mode,
    humanPlayer: snapshot.matchSettings.humanPlayer,
    computerPlayer: snapshot.computerPlayer,
    currentPlayer: snapshot.currentPlayer,
    currentTurnOwner: snapshot.isVsComputer ? (snapshot.isComputerTurn ? 'computer' : 'human') : 'player',
    agentCanPlay: snapshot.agentCanPlay,
    winner: snapshot.result.winner,
    isDraw: snapshot.result.isDraw,
    winningLine: snapshot.result.winningLine
      .map((index) => indexToCellId(index))
      .filter((cell): cell is NonNullable<ReturnType<typeof indexToCellId>> => cell !== null),
    legalMoves: snapshot.legalMoves,
    board: snapshot.boardCells,
    scores: snapshot.scores,
  };
}

function serializeHint(hint: MoveHint) {
  return {
    recommendedCell: hint.cell,
    reasonCode: hint.reasonCode,
    explanation: hint.summary,
  };
}

function createToolFailure(message: string, code = 'tool-error'): ToolResponse {
  const snapshot = getCurrentSnapshot();

  return {
    ok: false,
    code,
    message,
    gameState: snapshot ? serializeSnapshot(snapshot) : null,
  };
}

function serializeControllerResult<T>(result: ControllerResult<T>, extras?: (data: T) => Record<string, unknown>): ToolResponse {
  if (!result.ok) {
    return {
      ok: false,
      code: result.code,
      message: result.message,
      gameState: serializeSnapshot(result.snapshot),
    };
  }

  return {
    ok: true,
    message: result.message,
    gameState: serializeSnapshot(result.snapshot),
    ...(extras ? extras(result.data) : {}),
  };
}

function runTool<T>(action: () => ControllerResult<T>, extras?: (data: T) => Record<string, unknown>) {
  try {
    return serializeControllerResult(action(), extras);
  } catch (error) {
    return createToolFailure(
      error instanceof Error ? error.message : 'Unexpected error while executing the tool.',
      'unexpected-error',
    );
  }
}

type ToolRegistrar = <TInput extends Record<string, unknown>>(tool: ModelContextTool<TInput>) => void;

function registerTicTacToeTools(register: ToolRegistrar) {
      register({
        name: 'get_game_state',
        description: 'Read the live tic-tac-toe match state, including the board, turn, score, and legal moves.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        annotations: {
          readOnlyHint: true,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: () => {
          const snapshot = getCurrentSnapshot();

          return {
            ok: true,
            message: 'Fetched the current game state.',
            gameState: snapshot ? serializeSnapshot(snapshot) : null,
          };
        },
      });

      register({
        name: 'configure_match',
        description: 'Set the match mode and human marker. This restarts the current round but keeps the score.',
        inputSchema: {
          type: 'object',
          properties: {
            mode: {
              type: 'string',
              enum: ['pvp', 'vs-computer'],
              description: 'Choose pvp for two local players or vs-computer to play against the built-in AI.',
            },
            humanPlayer: {
              type: 'string',
              enum: ['X', 'O'],
              description: 'Choose the human marker. In pvp this value is stored but only matters in vs-computer mode.',
            },
          },
          required: ['mode', 'humanPlayer'],
        },
        annotations: {
          readOnlyHint: false,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: (input) => {
          const mode = input.mode;
          const humanPlayer = input.humanPlayer;

          if (!isValidMode(mode)) {
            return createToolFailure('Invalid mode. Use either "pvp" or "vs-computer".', 'invalid-mode');
          }

          if (!isValidPlayer(humanPlayer)) {
            return createToolFailure('Invalid humanPlayer. Use either "X" or "O".', 'invalid-player');
          }

          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The game controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(
            () => activeController.actions.configureMatch(mode, humanPlayer, { flush: true }),
          );
        },
      });

      register({
        name: 'clear_board',
        description: 'Clear the current round and keep the score.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        annotations: {
          readOnlyHint: false,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: () => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The game controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.clearBoard({ flush: true }));
        },
      });

      register({
        name: 'reset_score',
        description: 'Reset the board and both scores to start a fresh match.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        annotations: {
          readOnlyHint: false,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: () => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The game controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.resetScore({ flush: true }));
        },
      });

      register({
        name: 'play_move',
        description: 'Place the current turn marker on an empty cell and immediately update the board state.',
        inputSchema: {
          type: 'object',
          properties: {
            cell: {
              type: 'string',
              enum: [...CELL_IDS],
              description: 'Board position to play, such as center, top-left, or bottom-right.',
            },
          },
          required: ['cell'],
        },
        annotations: {
          readOnlyHint: false,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: (input) => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The game controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(
            () => activeController.actions.playMoveAtCell(typeof input.cell === 'string' ? input.cell : '', { flush: true, actor: 'tool' }),
            (data) => ({
              playedCell: data.playedCell,
            }),
          );
        },
      });

      register({
        name: 'get_move_hint',
        description: 'Return the strongest available move for the current playable turn without changing the board.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        annotations: {
          readOnlyHint: true,
          consequentialHint: false,
          untrustedContentHint: false,
        },
        execute: () => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The game controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.getMoveHint(), (data) => ({
            hint: serializeHint(data),
          }));
        },
      });
}

export function useWebMcpTools(controller: TicTacToeController) {
  const [isRegistered, setIsRegistered] = useState(() => getRegistry().isRegistered);
  const supported = isWebMcpSupported();

  useEffect(() => {
    const registry = getRegistry();
    registry.controller = controller;

    return () => {
      if (registry.controller === controller) {
        registry.controller = null;
      }
    };
  }, [controller]);

  useEffect(() => {
    const bridgeAbortController = new AbortController();
    registerTicTacToeTools((tool) => {
      registerLocalBridgeTool(tool, { signal: bridgeAbortController.signal });
    });

    return () => {
      bridgeAbortController.abort();
    };
  }, []);

  useEffect(() => {
    const modelContext = getModelContext();
    if (!supported || !modelContext) {
      return;
    }

    const registry = getRegistry();

    if (registry.isRegistered) {
      setIsRegistered(true);
      return;
    }

    const toolController = new AbortController();

    try {
      registerTicTacToeTools((tool) => {
        modelContext.registerTool(tool, { signal: toolController.signal });
      });

      registry.isRegistered = true;
      setIsRegistered(true);
    } catch (error) {
      registry.isRegistered = false;
      setIsRegistered(false);
      console.error('Failed to register WebMCP tools.', error);
      toolController.abort();
    }

    return undefined;
  }, [supported]);

  return supported && isRegistered;
}
