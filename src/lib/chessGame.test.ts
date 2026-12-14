import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  buildChessBoardCells,
  createChessPiece,
  formatChessClock,
  getChessStatus,
  getChessTimeControlConfig,
  hasSufficientMatingMaterial,
} from './chessGame';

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

  it('formats real chess clock displays with MM:SS above 20s and tenths below 20s', () => {
    expect(formatChessClock(null)).toBe('∞');
    expect(formatChessClock(600_000)).toBe('10:00');
    expect(formatChessClock(65_000)).toBe('01:05');
    expect(formatChessClock(19_800)).toBe('00:19.8');
    expect(formatChessClock(50)).toBe('00:00.1');
    expect(formatChessClock(0)).toBe('00:00.0');
  });

  it('provides standard Fischer time control presets', () => {
    expect(getChessTimeControlConfig('3+2')).toEqual({
      id: '3+2',
      label: '3+2',
      category: 'Blitz',
      initialMs: 180_000,
      incrementMs: 2_000,
    });
    expect(getChessTimeControlConfig('unlimited').initialMs).toBeNull();
  });

  it('awards a win on time when the opponent has mating material', () => {
    const chess = new Chess();
    const status = getChessStatus(chess, 'w');

    expect(status.phase).toBe('timeout');
    expect(status.winner).toBe('b');
    expect(status.headline).toBe('Time out. Black wins.');
  });

  it('declares a draw on timeout when the opponent has insufficient mating material (FIDE rule)', () => {
    // White has King + Queen, Black has lone King; if White flags, Black cannot checkmate
    const loneKingOpponent = new Chess('7k/8/8/8/8/8/4Q3/4K3 w - - 0 1');
    const drawStatus = getChessStatus(loneKingOpponent, 'w');
    expect(drawStatus.phase).toBe('draw');
    expect(drawStatus.winner).toBeNull();
    expect(drawStatus.drawReason).toBe('timeout vs insufficient material');

    // Conversely, if Black flags in the same position, White has K+Q and wins on time
    const winStatus = getChessStatus(loneKingOpponent, 'b');
    expect(winStatus.phase).toBe('timeout');
    expect(winStatus.winner).toBe('w');

    // Single knight is also insufficient mating material on timeout
    const singleKnight = new Chess('7k/6n1/8/8/8/8/4Q3/4K3 w - - 0 1');
    expect(hasSufficientMatingMaterial(singleKnight, 'b')).toBe(false);
    expect(getChessStatus(singleKnight, 'w').phase).toBe('draw');
  });
});
