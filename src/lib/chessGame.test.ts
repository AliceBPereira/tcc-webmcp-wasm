import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { buildChessBoardCells, createChessPiece, getChessStatus } from './chessGame';

describe('chessGame helpers', () => {
  it('creates a renderable piece descriptor', () => {
    expect(createChessPiece({ color: 'w', type: 'n' })).toEqual({
      color: 'w',
      type: 'n',
      glyph: '♘',
      label: 'White Knight',
    });
  });

  it('reports the opening position correctly', () => {
    const chess = new Chess();
    const status = getChessStatus(chess);

    expect(status.phase).toBe('active');
    expect(status.turn).toBe('w');
    expect(status.headline).toBe('White to move.');
  });

  it('detects checkmate', () => {
    const chess = new Chess('rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3');
    const status = getChessStatus(chess);

    expect(status.phase).toBe('checkmate');
    expect(status.winner).toBe('b');
  });

  it('detects stalemate', () => {
    const chess = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    const status = getChessStatus(chess);

    expect(status.phase).toBe('stalemate');
    expect(status.drawReason).toBe('stalemate');
  });

  it('marks legal knight moves on the board view', () => {
    const chess = new Chess();
    const moves = chess.moves({ square: 'g1', verbose: true });
    const cells = buildChessBoardCells(chess, 'g1', moves, null);

    expect(cells.find((cell) => cell.square === 'f3')?.isLegalMove).toBe(true);
    expect(cells.find((cell) => cell.square === 'h3')?.isLegalMove).toBe(true);
    expect(cells.find((cell) => cell.square === 'g1')?.isSelected).toBe(true);
  });
});
