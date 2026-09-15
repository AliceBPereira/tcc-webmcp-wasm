import { type Square } from 'chess.js';
import { best_move } from '../../engine-chess/pkg/chess_engine.js';

export type ChessEngineLevel = 1 | 2 | 3 | 4 | 5;

export type ChessEngineMove = {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
};

const UCI_MOVE_PATTERN = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;

let engineReady = true;

export async function initChessEngine() {
  engineReady = true;
}

export function isChessEngineReady() {
  return engineReady;
}

function assertEngineReady() {
  if (!engineReady) {
    throw new Error('The chess engine was used before initialization finished.');
  }
}

export function getBestMoveFromChessEngine(fen: string, level: ChessEngineLevel): ChessEngineMove | null {
  assertEngineReady();

  const uci = best_move(fen, level);
  const match = UCI_MOVE_PATTERN.exec(uci);

  if (!match) {
    return null;
  }

  const [, from, to, promotion] = match;

  return {
    from: from as Square,
    to: to as Square,
    promotion: promotion as ChessEngineMove['promotion'] | undefined,
  };
}
