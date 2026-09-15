import { describe, expect, it } from 'vitest';
import {
  cellIdToIndex,
  createDefaultMatchSettings,
  createEmptyBoard,
  getGameResult,
  getLegalMoveIds,
  getNextPlayer,
  getOpponent,
  indexToCellId,
} from './ticTacToe';

describe('ticTacToe helpers', () => {
  it('creates an empty board', () => {
    expect(createEmptyBoard()).toEqual([null, null, null, null, null, null, null, null, null]);
  });

  it('returns the next player', () => {
    expect(getNextPlayer('X')).toBe('O');
    expect(getNextPlayer('O')).toBe('X');
  });

  it('returns the opponent player', () => {
    expect(getOpponent('X')).toBe('O');
    expect(getOpponent('O')).toBe('X');
  });

  it('creates default match settings', () => {
    expect(createDefaultMatchSettings()).toEqual({
      mode: 'pvp',
      humanPlayer: 'X',
    });
  });

  it('maps cell ids and indexes', () => {
    expect(indexToCellId(4)).toBe('center');
    expect(cellIdToIndex('bottom-right')).toBe(8);
    expect(indexToCellId(99)).toBeNull();
    expect(cellIdToIndex('unknown')).toBeNull();
  });

  it('lists legal move ids', () => {
    expect(getLegalMoveIds(['X', null, null, 'O', null, null, null, null, 'X'])).toEqual([
      'top-center',
      'top-right',
      'center',
      'middle-right',
      'bottom-left',
      'bottom-center',
    ]);
  });

  it('detects a winning line', () => {
    const result = getGameResult(['X', 'X', 'X', null, 'O', null, 'O', null, null]);

    expect(result).toEqual({
      winner: 'X',
      winningLine: [0, 1, 2],
      isDraw: false,
    });
  });

  it('detects a draw', () => {
    const result = getGameResult(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']);

    expect(result).toEqual({
      winner: null,
      winningLine: [],
      isDraw: true,
    });
  });
});
