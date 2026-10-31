import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { ChessEngineLevel } from './chessEngine';

export const PROMOTION_PIECES = ['q', 'r', 'b', 'n'] as const;
export const CHESS_ENGINE_LEVELS = [1, 2, 3, 4, 5] as const;

export type PromotionPiece = (typeof PROMOTION_PIECES)[number];
export type ChessMode = 'pvp' | 'vs-computer';
export type ChessMatchSettings = {
  mode: ChessMode;
  humanColor: Color;
  engineLevel: ChessEngineLevel;
  // Optional: when set, indicates which color (w|b) an agent should play as in pvp mode.
  agentColor?: Color | null;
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

export type ChessStatus = {
  turn: Color;
  phase: 'active' | 'check' | 'checkmate' | 'stalemate' | 'draw';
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
  };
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

export function getChessStatus(chess: Chess): ChessStatus {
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
