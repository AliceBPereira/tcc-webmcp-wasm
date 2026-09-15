import { SQUARES, type Square } from 'chess.js';
import { useEffect, useState } from 'react';
import { getEngineLevelLabel, getColorName, type PromotionPiece } from '../lib/chessGame';
import type { ChessController, ChessControllerResult, ChessMoveHint, ChessSnapshot } from './useChessController';

type ToolResponse = {
  ok: boolean;
  message: string;
  code?: string;
  gameState: ReturnType<typeof serializeSnapshot> | null;
  [key: string]: unknown;
};

type WebMcpRegistry = {
  controller: ChessController | null;
  isRegistered: boolean;
};

const PROMOTION_INPUTS = ['queen', 'rook', 'bishop', 'knight'] as const;

function isWebMcpSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.modelContext?.registerTool === 'function';
}

function getRegistry() {
  const globalScope = globalThis as typeof globalThis & {
    __chessWebMcpRegistry?: WebMcpRegistry;
  };

  if (!globalScope.__chessWebMcpRegistry) {
    globalScope.__chessWebMcpRegistry = {
      controller: null,
      isRegistered: false,
    };
  }

  return globalScope.__chessWebMcpRegistry;
}

function getCurrentSnapshot() {
  return getRegistry().controller?.getSnapshot() ?? null;
}

function isValidMode(value: unknown): value is 'pvp' | 'vs-computer' {
  return value === 'pvp' || value === 'vs-computer';
}

function isValidColor(value: unknown): value is 'white' | 'black' {
  return value === 'white' || value === 'black';
}

function isValidLevel(value: unknown): value is 1 | 2 | 3 | 4 | 5 {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function isValidSquare(value: unknown): value is Square {
  return typeof value === 'string' && SQUARES.includes(value as Square);
}

function mapColorInput(value: 'white' | 'black') {
  return value === 'white' ? 'w' : 'b';
}

function mapPromotionInput(value: unknown): PromotionPiece | undefined {
  switch (value) {
    case 'queen':
      return 'q';
    case 'rook':
      return 'r';
    case 'bishop':
      return 'b';
    case 'knight':
      return 'n';
    default:
      return undefined;
  }
}

function serializeSnapshot(snapshot: ChessSnapshot) {
  return {
    mode: snapshot.matchSettings.mode,
    humanColor: getColorName(snapshot.matchSettings.humanColor),
    computerColor: snapshot.computerColor ? getColorName(snapshot.computerColor) : null,
    engineLevel: snapshot.matchSettings.engineLevel,
    engineLevelLabel: getEngineLevelLabel(snapshot.matchSettings.engineLevel),
    turn: getColorName(snapshot.turn),
    currentTurnOwner: snapshot.matchSettings.mode === 'vs-computer'
      ? snapshot.isComputerTurn
        ? 'computer'
        : 'human'
      : 'player',
    agentCanPlay: snapshot.agentCanPlay,
    phase: snapshot.status.phase,
    winner: snapshot.status.winner ? getColorName(snapshot.status.winner) : null,
    drawReason: snapshot.status.drawReason,
    fen: snapshot.fen,
    lastMove: snapshot.lastMove,
    selectedSquare: snapshot.selectedSquare,
    legalMovesForSelection: snapshot.legalMoves,
    pendingPromotion: snapshot.pendingPromotion
      ? {
          fromSquare: snapshot.pendingPromotion.from,
          toSquare: snapshot.pendingPromotion.to,
          color: getColorName(snapshot.pendingPromotion.color),
          options: snapshot.pendingPromotion.options.map((option) => option.label),
        }
      : null,
    board: snapshot.boardCells.map((cell) => ({
      square: cell.square,
      color: cell.boardColor,
      piece: cell.piece
        ? {
            color: getColorName(cell.piece.color),
            type: cell.piece.type,
            label: cell.piece.label,
          }
        : null,
      isSelected: cell.isSelected,
      isLegalMove: cell.isLegalMove,
      isCaptureMove: cell.isCaptureMove,
      isLastMove: cell.isLastMove,
      isCheck: cell.isCheck,
    })),
    scores: snapshot.scores,
  };
}

function serializeHint(hint: ChessMoveHint) {
  return {
    move: {
      fromSquare: hint.move.fromSquare,
      toSquare: hint.move.toSquare,
      promotion: hint.move.promotion,
      san: hint.move.san,
      uci: hint.move.uci,
    },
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

function serializeControllerResult<T>(result: ChessControllerResult<T>, extras?: (data: T) => Record<string, unknown>): ToolResponse {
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

function runTool<T>(action: () => ChessControllerResult<T>, extras?: (data: T) => Record<string, unknown>) {
  try {
    return serializeControllerResult(action(), extras);
  } catch (error) {
    return createToolFailure(
      error instanceof Error ? error.message : 'Unexpected error while executing the chess tool.',
      'unexpected-error',
    );
  }
}

export function useChessWebMcpTools(controller: ChessController) {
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
    if (!supported || !navigator.modelContext) {
      return;
    }

    const registry = getRegistry();

    if (registry.isRegistered) {
      setIsRegistered(true);
      return;
    }

    const toolController = new AbortController();

    const register = <TInput extends Record<string, unknown>>(tool: ModelContextTool<TInput>) => {
      navigator.modelContext?.registerTool(tool, { signal: toolController.signal });
    };

    try {
      register({
        name: 'get_chess_state',
        description: 'Read the live chess match state, including the board, turn, current mode, score, and pending promotion state.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          const snapshot = getCurrentSnapshot();

          return {
            ok: true,
            message: 'Fetched the current chess game state.',
            gameState: snapshot ? serializeSnapshot(snapshot) : null,
          };
        },
      });

      register({
        name: 'configure_chess_match',
        description: 'Set the chess mode, human color, and engine difficulty. This restarts the current round but keeps the score.',
        inputSchema: {
          type: 'object',
          properties: {
            mode: {
              type: 'string',
              enum: ['pvp', 'vs-computer'],
              description: 'Choose pvp for two local players or vs-computer to play against the built-in Rust engine.',
            },
            humanColor: {
              type: 'string',
              enum: ['white', 'black'],
              description: 'Choose the human side. In pvp this value is stored but only matters in vs-computer mode.',
            },
            engineLevel: {
              type: 'number',
              enum: [1, 2, 3, 4, 5],
              description: 'Engine difficulty from 1 (Beginner) to 5 (Expert).',
            },
          },
          required: ['mode', 'humanColor', 'engineLevel'],
        },
        execute: (input) => {
          const mode = input.mode;
          const humanColor = input.humanColor;
          const engineLevel = input.engineLevel;

          if (!isValidMode(mode)) {
            return createToolFailure('Invalid mode. Use either "pvp" or "vs-computer".', 'invalid-mode');
          }

          if (!isValidColor(humanColor)) {
            return createToolFailure('Invalid humanColor. Use either "white" or "black".', 'invalid-color');
          }

          if (!isValidLevel(engineLevel)) {
            return createToolFailure('Invalid engineLevel. Use a number from 1 to 5.', 'invalid-level');
          }

          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The chess controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.configureMatch({
            mode,
            humanColor: mapColorInput(humanColor),
            engineLevel,
          }, { flush: true }));
        },
      });

      register({
        name: 'get_legal_moves',
        description: 'List every legal destination for the piece on a given square in the current chess position.',
        inputSchema: {
          type: 'object',
          properties: {
            fromSquare: {
              type: 'string',
              enum: [...SQUARES],
              description: 'Starting square of the piece, such as e2 or g1.',
            },
          },
          required: ['fromSquare'],
        },
        execute: (input) => {
          const fromSquare = input.fromSquare;

          if (!isValidSquare(fromSquare)) {
            return createToolFailure('Invalid fromSquare. Use a valid chess square such as e2 or g1.', 'invalid-square');
          }

          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The chess controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.getLegalMoves(fromSquare), (data) => ({
            legalMoves: data.legalMoves,
            fromSquare: data.fromSquare,
          }));
        },
      });

      register({
        name: 'play_chess_move',
        description: 'Play a legal chess move immediately, using explicit from and to squares. Provide promotion when a pawn promotes.',
        inputSchema: {
          type: 'object',
          properties: {
            fromSquare: {
              type: 'string',
              enum: [...SQUARES],
              description: 'Starting square of the move, such as e2.',
            },
            toSquare: {
              type: 'string',
              enum: [...SQUARES],
              description: 'Destination square of the move, such as e4.',
            },
            promotion: {
              type: 'string',
              enum: [...PROMOTION_INPUTS],
              description: 'Required only when the move promotes a pawn. Choose queen, rook, bishop, or knight.',
            },
          },
          required: ['fromSquare', 'toSquare'],
        },
        execute: (input) => {
          const fromSquare = input.fromSquare;
          const toSquare = input.toSquare;
          const promotion = input.promotion;

          if (!isValidSquare(fromSquare)) {
            return createToolFailure('Invalid fromSquare. Use a valid chess square such as e2 or g1.', 'invalid-square');
          }

          if (!isValidSquare(toSquare)) {
            return createToolFailure('Invalid toSquare. Use a valid chess square such as e4 or c6.', 'invalid-square');
          }

          if (promotion !== undefined && mapPromotionInput(promotion) === undefined) {
            return createToolFailure('Invalid promotion. Use queen, rook, bishop, or knight.', 'invalid-promotion');
          }

          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The chess controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(
            () => activeController.actions.playMove({
              from: fromSquare,
              to: toSquare,
              promotion: mapPromotionInput(promotion),
            }, { flush: true, actor: 'tool' }),
            (data) => ({
              playedMove: data.move,
            }),
          );
        },
      });

      register({
        name: 'get_chess_hint',
        description: 'Return the strongest available chess move for the current playable turn without changing the board.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The chess controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.getMoveHint(), (data) => ({
            hint: serializeHint(data),
          }));
        },
      });

      register({
        name: 'clear_chess_board',
        description: 'Reset the current chess round to the standard opening position and keep the score.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The chess controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.clearBoard({ flush: true }));
        },
      });

      register({
        name: 'reset_chess_score',
        description: 'Reset the chess round and clear White wins, Black wins, and draws.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        execute: () => {
          const activeController = getRegistry().controller;

          if (!activeController) {
            return createToolFailure('The chess controller is not ready yet.', 'controller-unavailable');
          }

          return runTool(() => activeController.actions.resetScore({ flush: true }));
        },
      });

      registry.isRegistered = true;
      setIsRegistered(true);
    } catch (error) {
      registry.isRegistered = false;
      setIsRegistered(false);
      console.error('Failed to register chess WebMCP tools.', error);
      toolController.abort();
    }

    return undefined;
  }, [supported]);

  return supported && isRegistered;
}
