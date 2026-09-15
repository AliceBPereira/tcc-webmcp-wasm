import type { CSSProperties } from 'react';
import { cn } from '../lib/cn';
import type { CellValue } from '../lib/ticTacToe';

type GameCellProps = {
  index: number;
  value: CellValue;
  rotation: string;
  isWinning: boolean;
  isBoardLocked: boolean;
  onSelect: (index: number) => void;
};

export function GameCell({
  index,
  value,
  rotation,
  isWinning,
  isBoardLocked,
  onSelect,
}: GameCellProps) {
  const isDisabled = value !== null || isBoardLocked;
  const markerClassName = value === 'X' ? 'marker marker-x' : 'marker marker-o';

  return (
    <button
      type="button"
      className={cn('board-cell size-full min-h-[88px]', isWinning && 'board-cell--winner')}
      style={{ '--cell-rotation': rotation } as CSSProperties}
      onClick={() => onSelect(index)}
      disabled={isDisabled}
      aria-label={
        value === null ? `Cell ${index + 1}, empty` : `Cell ${index + 1}, occupied by player ${value}`
      }
    >
      {value ? <span className={markerClassName} aria-hidden="true" /> : <span className="sr-only">Empty</span>}
    </button>
  );
}
