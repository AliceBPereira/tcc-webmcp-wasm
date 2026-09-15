import type { Square } from 'chess.js';
import { cn } from '../../lib/cn';
import type { ChessBoardCell } from '../../lib/chessGame';

type ChessSquareProps = {
  cell: ChessBoardCell;
  isBoardLocked: boolean;
  onSquareSelect: (square: Square) => void;
};

function getSquareAriaLabel(cell: ChessBoardCell) {
  const details = [cell.square.toUpperCase(), cell.boardColor === 'light' ? 'light square' : 'dark square'];

  if (cell.piece) {
    details.push(cell.piece.label);
  } else {
    details.push('empty');
  }

  if (cell.isSelected) {
    details.push('selected');
  }

  if (cell.isLegalMove) {
    details.push(cell.isCaptureMove ? 'capture available' : 'legal move');
  }

  if (cell.isCheck) {
    details.push('king in check');
  }

  return details.join(', ');
}

export function ChessSquare({ cell, isBoardLocked, onSquareSelect }: ChessSquareProps) {
  return (
    <button
      type="button"
      className={cn(
        'chess-square',
        cell.boardColor === 'light' ? 'chess-square--light' : 'chess-square--dark',
        cell.isLastMove && 'chess-square--last-move',
        cell.isSelected && 'chess-square--selected',
        cell.isCheck && 'chess-square--check',
        cell.isLegalMove && cell.isCaptureMove && 'chess-square--capture',
      )}
      onClick={() => onSquareSelect(cell.square)}
      disabled={isBoardLocked}
      aria-label={getSquareAriaLabel(cell)}
    >
      {cell.piece ? (
        <span
          className={cn('chess-piece', cell.piece.color === 'w' ? 'chess-piece--white' : 'chess-piece--black')}
          aria-hidden="true"
        >
          {cell.piece.glyph}
        </span>
      ) : null}

      {cell.isLegalMove && !cell.isCaptureMove ? <span className="chess-move-dot" aria-hidden="true" /> : null}
      {cell.isLegalMove && cell.isCaptureMove ? <span className="chess-capture-ring" aria-hidden="true" /> : null}
    </button>
  );
}
