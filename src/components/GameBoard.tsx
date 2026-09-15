import type { CSSProperties } from 'react';
import { GameCell } from './GameCell';
import type { BoardState } from '../lib/ticTacToe';

const CELL_ROTATIONS = ['-1.2deg', '0.9deg', '-0.5deg', '1.3deg', '0deg', '-1deg', '0.7deg', '-0.6deg', '1deg'];

function getWinLineStyle(winningLine: number[]): CSSProperties | null {
  const lineKey = winningLine.join('-');

  switch (lineKey) {
    case '0-1-2':
      return {
        '--win-line-x': '50%',
        '--win-line-y': 'calc((100% - (var(--board-gap) * 2)) / 6)',
        '--win-line-width': '88%',
        '--win-line-rotation': '0deg',
      } as CSSProperties;
    case '3-4-5':
      return {
        '--win-line-x': '50%',
        '--win-line-y': '50%',
        '--win-line-width': '88%',
        '--win-line-rotation': '0deg',
      } as CSSProperties;
    case '6-7-8':
      return {
        '--win-line-x': '50%',
        '--win-line-y': 'calc(100% - ((100% - (var(--board-gap) * 2)) / 6))',
        '--win-line-width': '88%',
        '--win-line-rotation': '0deg',
      } as CSSProperties;
    case '0-3-6':
      return {
        '--win-line-x': 'calc((100% - (var(--board-gap) * 2)) / 6)',
        '--win-line-y': '50%',
        '--win-line-width': '88%',
        '--win-line-rotation': '90deg',
      } as CSSProperties;
    case '1-4-7':
      return {
        '--win-line-x': '50%',
        '--win-line-y': '50%',
        '--win-line-width': '88%',
        '--win-line-rotation': '90deg',
      } as CSSProperties;
    case '2-5-8':
      return {
        '--win-line-x': 'calc(100% - ((100% - (var(--board-gap) * 2)) / 6))',
        '--win-line-y': '50%',
        '--win-line-width': '88%',
        '--win-line-rotation': '90deg',
      } as CSSProperties;
    case '0-4-8':
      return {
        '--win-line-x': '50%',
        '--win-line-y': '50%',
        '--win-line-width': '112%',
        '--win-line-rotation': '45deg',
      } as CSSProperties;
    case '2-4-6':
      return {
        '--win-line-x': '50%',
        '--win-line-y': '50%',
        '--win-line-width': '112%',
        '--win-line-rotation': '-45deg',
      } as CSSProperties;
    default:
      return null;
  }
}

type GameBoardProps = {
  board: BoardState;
  winningLine: number[];
  isBoardLocked: boolean;
  onCellSelect: (index: number) => void;
};

export function GameBoard({ board, winningLine, isBoardLocked, onCellSelect }: GameBoardProps) {
  const winLineStyle = getWinLineStyle(winningLine);

  return (
    <section className="cardboard-board" aria-label="Tic-tac-toe board">
      {winLineStyle ? (
        <div className="board-overlay" aria-hidden="true">
          <div className="win-line" style={winLineStyle} />
        </div>
      ) : null}

      <div className="board-grid">
        {board.map((cell, index) => (
          <GameCell
            key={index}
            index={index}
            value={cell}
            rotation={CELL_ROTATIONS[index]}
            isWinning={winningLine.includes(index)}
            isBoardLocked={isBoardLocked}
            onSelect={onCellSelect}
          />
        ))}
      </div>
    </section>
  );
}
