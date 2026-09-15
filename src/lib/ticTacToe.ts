export const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export const CELL_IDS = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
] as const;

export const ENGINE_EMPTY = 0;
export const ENGINE_X = 1;
export const ENGINE_O = 2;

export type Player = 'X' | 'O';
export type CellValue = Player | null;
export type BoardState = CellValue[];
export type ScoreState = Record<Player, number>;
export type GameMode = 'pvp' | 'vs-computer';
export type CellId = (typeof CELL_IDS)[number];

export type BoardCell = {
  cell: CellId;
  value: CellValue;
};

export type MatchSettings = {
  mode: GameMode;
  humanPlayer: Player;
};

export type GameResult = {
  winner: Player | null;
  winningLine: number[];
  isDraw: boolean;
};

export function createEmptyBoard(): BoardState {
  return Array.from({ length: 9 }, () => null);
}

export function createEmptyScores(): ScoreState {
  return { X: 0, O: 0 };
}

export function createDefaultMatchSettings(): MatchSettings {
  return {
    mode: 'pvp',
    humanPlayer: 'X',
  };
}

export function getNextPlayer(player: Player): Player {
  return player === 'X' ? 'O' : 'X';
}

export function getOpponent(player: Player): Player {
  return getNextPlayer(player);
}

export function indexToCellId(index: number): CellId | null {
  return CELL_IDS[index] ?? null;
}

export function cellIdToIndex(cell: string): number | null {
  const index = CELL_IDS.indexOf(cell as CellId);
  return index >= 0 ? index : null;
}

export function getBoardCells(board: BoardState): BoardCell[] {
  return CELL_IDS.map((cell, index) => ({
    cell,
    value: board[index] ?? null,
  }));
}

export function getLegalMoveIndices(board: BoardState): number[] {
  const legalMoves: number[] = [];

  for (let index = 0; index < board.length; index += 1) {
    if (board[index] === null) {
      legalMoves.push(index);
    }
  }

  return legalMoves;
}

export function getLegalMoveIds(board: BoardState): CellId[] {
  return getLegalMoveIndices(board)
    .map((index) => indexToCellId(index))
    .filter((cell): cell is CellId => cell !== null);
}

export function playerToEngineValue(player: Player): number {
  return player === 'X' ? ENGINE_X : ENGINE_O;
}

export function engineValueToPlayer(value: number): Player | null {
  if (value === ENGINE_X) {
    return 'X';
  }

  if (value === ENGINE_O) {
    return 'O';
  }

  return null;
}

export function boardToEngineCells(board: BoardState): Uint8Array {
  return Uint8Array.from(
    board.map((cell) => {
      if (cell === 'X') {
        return ENGINE_X;
      }

      if (cell === 'O') {
        return ENGINE_O;
      }

      return ENGINE_EMPTY;
    }),
  );
}

export function createGameResult(winnerValue: number, winningLineIndex: number, draw: boolean): GameResult {
  return {
    winner: engineValueToPlayer(winnerValue),
    winningLine: winningLineIndex >= 0 ? [...WINNING_LINES[winningLineIndex]] : [],
    isDraw: draw,
  };
}

export function getGameResult(board: BoardState): GameResult {
  for (const line of WINNING_LINES) {
    const [first, second, third] = line;
    const value = board[first];

    if (value && value === board[second] && value === board[third]) {
      return {
        winner: value,
        winningLine: [...line],
        isDraw: false,
      };
    }
  }

  return {
    winner: null,
    winningLine: [],
    isDraw: board.every((cell) => cell !== null),
  };
}
