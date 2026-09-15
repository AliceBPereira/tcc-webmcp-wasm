import { best_move, get_winner, get_winning_line_index, is_draw_board } from '../../engine/pkg/tic_tac_toe_engine.js';
import { boardToEngineCells, createGameResult, playerToEngineValue, type BoardState, type GameResult, type Player } from './ticTacToe';

let engineReady = true;

export async function initWasmEngine() {
  engineReady = true;
}

export function isWasmEngineReady() {
  return engineReady;
}

function assertEngineReady() {
  if (!engineReady) {
    throw new Error('The Rust/WASM engine was used before initialization finished.');
  }
}

export function getGameResultFromWasm(board: BoardState): GameResult {
  assertEngineReady();

  const engineBoard = boardToEngineCells(board);
  return createGameResult(
    get_winner(engineBoard),
    get_winning_line_index(engineBoard),
    is_draw_board(engineBoard),
  );
}

export function getBestMoveFromWasm(board: BoardState, player: Player): number | null {
  assertEngineReady();

  const move = best_move(boardToEngineCells(board), playerToEngineValue(player));
  return move >= 0 ? move : null;
}
