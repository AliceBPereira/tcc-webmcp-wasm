import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { ChessEngineLevel } from './chessEngine';

export const PROMOTION_PIECES = ['q', 'r', 'b', 'n'] as const;
export const CHESS_ENGINE_LEVELS = [1, 2, 3, 4, 5] as const;
export const CHESS_TIME_CONTROLS = [
  '1+0',
  '2+1',
  '3+0',
  '3+2',
  '5+0',
  '5+3',
  '10+0',
  '15+10',
  'unlimited',
] as const;

export type PromotionPiece = (typeof PROMOTION_PIECES)[number];
export type ChessMode = 'pvp' | 'vs-computer';
export type ChessTimeControl = (typeof CHESS_TIME_CONTROLS)[number];

export type ChessTimeControlConfig = {
  id: ChessTimeControl;
  label: string;
  category: 'Bullet' | 'Blitz' | 'Rapid' | 'Unlimited';
  initialMs: number | null;
  incrementMs: number;
};

export const DEFAULT_CHESS_TIME_CONTROL: ChessTimeControl = '10+0';

const TIME_CONTROL_CONFIGS: Record<ChessTimeControl, ChessTimeControlConfig> = {
  '1+0': {
    id: '1+0',
    label: '1+0',
    category: 'Bullet',
    initialMs: 60_000,
    incrementMs: 0,
  },
  '2+1': {
    id: '2+1',
    label: '2+1',
    category: 'Bullet',
    initialMs: 120_000,
    incrementMs: 1_000,
  },
  '3+0': {
    id: '3+0',
    label: '3+0',
    category: 'Blitz',
    initialMs: 180_000,
    incrementMs: 0,
  },
  '3+2': {
    id: '3+2',
    label: '3+2',
    category: 'Blitz',
    initialMs: 180_000,
    incrementMs: 2_000,
  },
  '5+0': {
    id: '5+0',
    label: '5+0',
    category: 'Blitz',
    initialMs: 300_000,
    incrementMs: 0,
  },
  '5+3': {
    id: '5+3',
    label: '5+3',
    category: 'Blitz',
    initialMs: 300_000,
    incrementMs: 3_000,
  },
  '10+0': {
    id: '10+0',
    label: '10+0',
    category: 'Rapid',
    initialMs: 600_000,
    incrementMs: 0,
  },
  '15+10': {
    id: '15+10',
    label: '15+10',
    category: 'Rapid',
    initialMs: 900_000,
    incrementMs: 10_000,
  },
  unlimited: {
    id: 'unlimited',
    label: 'Unlimited',
    category: 'Unlimited',
    initialMs: null,
    incrementMs: 0,
  },
};

export type ChessMatchSettings = {
  mode: ChessMode;
  humanColor: Color;
  engineLevel: ChessEngineLevel;
  // Optional: when set, indicates which color (w|b) an agent should play as in pvp mode.
  agentColor?: Color | null;
  timeControl?: ChessTimeControl;
};

export type ChessScoreState = {
  whiteWins: number;
  blackWins: number;
  draws: number;
};

export type ChessBoardPiece = {
  color: Color;
  type: PieceSymbol;
  glyph: string;
  label: string;
};

export type ChessBoardCell = {
  square: Square;
  boardColor: 'light' | 'dark';
  piece: ChessBoardPiece | null;
  isSelected: boolean;
  isLegalMove: boolean;
  isCaptureMove: boolean;
  isLastMove: boolean;
  isCheck: boolean;
};

export type ChessPhase = 'active' | 'check' | 'checkmate' | 'stalemate' | 'draw' | 'timeout';

export type ChessStatus = {
  turn: Color;
  phase: ChessPhase;
  winner: Color | null;
  headline: string;
  detail: string;
  drawReason: string | null;
};

export function createDefaultChessMatchSettings(): ChessMatchSettings {
  return {
    mode: 'pvp',
    humanColor: 'w',
    engineLevel: 3,
    agentColor: null,
    timeControl: DEFAULT_CHESS_TIME_CONTROL,
  };
}

export function getChessTimeControlConfig(timeControl?: ChessTimeControl): ChessTimeControlConfig {
  return TIME_CONTROL_CONFIGS[timeControl ?? DEFAULT_CHESS_TIME_CONTROL] ?? TIME_CONTROL_CONFIGS[DEFAULT_CHESS_TIME_CONTROL];
}

export function getChessTimeControlLabel(timeControl?: ChessTimeControl): string {
  const config = getChessTimeControlConfig(timeControl);
  if (config.id === 'unlimited') {
    return 'Unlimited';
  }
  return `${config.label} (${config.category})`;
}

export function formatChessClock(ms: number | null): string {
  if (ms === null) {
    return '∞';
  }

  const clamped = Math.max(0, ms);
  if (clamped === 0) {
    return '00:00.0';
  }

  if (clamped < 20_000) {
    const totalTenths = Math.ceil(clamped / 100);
    const minutes = Math.floor(totalTenths / 600);
    const seconds = Math.floor((totalTenths % 600) / 10);
    const tenths = totalTenths % 10;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${tenths}`;
  }

  const totalSeconds = Math.ceil(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export function isLowChessTime(ms: number | null): boolean {
  return ms !== null && ms > 0 && ms < 30_000;
}

export function isCriticalChessTime(ms: number | null): boolean {
  return ms !== null && ms > 0 && ms < 10_000;
}

export function isChessRoundFinished(phase: ChessPhase): boolean {
  return phase === 'checkmate' || phase === 'stalemate' || phase === 'draw' || phase === 'timeout';
}

export function hasSufficientMatingMaterial(chess: Chess, color: Color): boolean {
  let pawns = 0;
  let rooks = 0;
  let queens = 0;
  let knights = 0;
  let lightBishops = 0;
  let darkBishops = 0;

  for (const square of SQUARES) {
    const piece = chess.get(square);
    if (!piece || piece.color !== color) {
      continue;
    }

    switch (piece.type) {
      case 'p':
        pawns += 1;
        break;
      case 'r':
        rooks += 1;
        break;
      case 'q':
        queens += 1;
        break;
      case 'n':
        knights += 1;
        break;
      case 'b':
        if (chess.squareColor(square) === 'light') {
          lightBishops += 1;
        } else {
          darkBishops += 1;
        }
        break;
      default:
        break;
    }
  }

  if (pawns > 0 || rooks > 0 || queens > 0) {
    return true;
  }

  const totalBishops = lightBishops + darkBishops;
  if (totalBishops >= 1 && knights >= 1) {
    return true;
  }

  if (lightBishops >= 1 && darkBishops >= 1) {
    return true;
  }

  if (knights >= 3) {
    return true;
  }

  return false;
}

const PIECE_GLYPHS: Record<Color, Record<PieceSymbol, string>> = {
  w: {
    p: '♙',
    n: '♘',
    b: '♗',
    r: '♖',
    q: '♕',
    k: '♔',
  },
  b: {
    p: '♟',
    n: '♞',
    b: '♝',
    r: '♜',
    q: '♛',
    k: '♚',
  },
};

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export function createEmptyChessScores(): ChessScoreState {
  return {
    whiteWins: 0,
    blackWins: 0,
    draws: 0,
  };
}

export function getColorName(color: Color) {
  return color === 'w' ? 'White' : 'Black';
}

export function getChessModeLabel(mode: ChessMode) {
  return mode === 'pvp' ? 'PVP' : 'Vs Computer';
}

export function getEngineLevelLabel(level: ChessEngineLevel) {
  switch (level) {
    case 1:
      return 'Beginner';
    case 2:
      return 'Easy';
    case 3:
      return 'Medium';
    case 4:
      return 'Hard';
    default:
      return 'Expert';
  }
}

export function getOpponentColor(color: Color): Color {
  return color === 'w' ? 'b' : 'w';
}

export function getPieceName(piece: PieceSymbol) {
  return PIECE_NAMES[piece];
}

export function createChessPiece(
  piece: { color: Color; type: PieceSymbol } | null | undefined,
): ChessBoardPiece | null {
  if (!piece) {
    return null;
  }

  return {
    color: piece.color,
    type: piece.type,
    glyph: PIECE_GLYPHS[piece.color][piece.type],
    label: `${getColorName(piece.color)} ${getPieceName(piece.type)}`,
  };
}

export function getPromotionOptions(color: Color) {
  return PROMOTION_PIECES.map((piece) => createChessPiece({ color, type: piece })).filter(
    (option): option is ChessBoardPiece => option !== null,
  );
}

export function formatMoveTargets(moves: Array<{ toSquare: Square; promotion?: PromotionPiece }>) {
  return moves
    .map((move) => `${move.toSquare.toUpperCase()}${move.promotion ? `=${getPieceName(move.promotion)}` : ''}`)
    .sort((left, right) => left.localeCompare(right))
    .join(', ');
}

export function describeMove(move: { color: Color; san: string } | null) {
  if (!move) {
    return 'No moves played yet.';
  }

  return `${getColorName(move.color)} played ${move.san}.`;
}

function getDrawReason(chess: Chess) {
  if (chess.isThreefoldRepetition()) {
    return 'threefold repetition';
  }

  if (chess.isDrawByFiftyMoves()) {
    return 'the fifty-move rule';
  }

  if (chess.isInsufficientMaterial()) {
    return 'insufficient material';
  }

  return 'an official draw condition';
}

export function getChessStatus(chess: Chess, flaggedColor: Color | null = null): ChessStatus {
  const turn = chess.turn();
  const hasMoves = chess.history().length > 0;

  if (chess.isCheckmate()) {
    const winner = getOpponentColor(turn);

    return {
      turn,
      phase: 'checkmate',
      winner,
      headline: `Checkmate. ${getColorName(winner)} wins.`,
      detail: `${getColorName(turn)} has no legal moves and is in check.`,
      drawReason: null,
    };
  }

  if (chess.isStalemate()) {
    return {
      turn,
      phase: 'stalemate',
      winner: null,
      headline: 'Stalemate.',
      detail: `${getColorName(turn)} has no legal moves, but the king is not in check.`,
      drawReason: 'stalemate',
    };
  }

  if (chess.isDraw()) {
    const drawReason = getDrawReason(chess);

    return {
      turn,
      phase: 'draw',
      winner: null,
      headline: 'Draw.',
      detail: `The round ended by ${drawReason}.`,
      drawReason,
    };
  }

  if (flaggedColor) {
    const opponent = getOpponentColor(flaggedColor);
    if (!hasSufficientMatingMaterial(chess, opponent)) {
      return {
        turn,
        phase: 'draw',
        winner: null,
        headline: 'Draw.',
        detail: `${getColorName(flaggedColor)} ran out of time, but ${getColorName(opponent)} has insufficient material to checkmate.`,
        drawReason: 'timeout vs insufficient material',
      };
    }

    return {
      turn,
      phase: 'timeout',
      winner: opponent,
      headline: `Time out. ${getColorName(opponent)} wins.`,
      detail: `${getColorName(flaggedColor)} ran out of time (flagged).`,
      drawReason: null,
    };
  }

  if (chess.isCheck()) {
    return {
      turn,
      phase: 'check',
      winner: null,
      headline: `${getColorName(turn)} to move.`,
      detail: `${getColorName(turn)} is in check.`,
      drawReason: null,
    };
  }

  return {
    turn,
    phase: 'active',
    winner: null,
    headline: `${getColorName(turn)} to move.`,
    detail: hasMoves ? `Choose any legal move for ${getColorName(turn)}.` : 'White opens the round.',
    drawReason: null,
  };
}

export function buildChessBoardCells(
  chess: Chess,
  selectedSquare: Square | null,
  legalMoves: Move[],
  lastMove: Move | null,
): ChessBoardCell[] {
  const turn = chess.turn();
  const isCheck = chess.isCheck();

  return SQUARES.map((square) => {
    const piece = chess.get(square);
    const legalTargets = legalMoves.filter((move) => move.to === square);

    return {
      square,
      boardColor: chess.squareColor(square) ?? 'light',
      piece: createChessPiece(piece),
      isSelected: selectedSquare === square,
      isLegalMove: legalTargets.length > 0,
      isCaptureMove: legalTargets.some((move) => move.isCapture() || move.isEnPassant()),
      isLastMove: Boolean(lastMove && (lastMove.from === square || lastMove.to === square)),
      isCheck: Boolean(piece && piece.type === 'k' && piece.color === turn && isCheck),
    };
  });
}
