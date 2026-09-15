import type { Square } from 'chess.js';
import type { ChessSnapshot } from '../../hooks/useChessController';
import { ChessSquare } from './ChessSquare';

const FILE_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const RANK_LABELS = ['8', '7', '6', '5', '4', '3', '2', '1'];

type ChessBoardProps = {
  cells: ChessSnapshot['boardCells'];
  isBoardLocked: boolean;
  onSquareSelect: (square: Square) => void;
};

export function ChessBoard({ cells, isBoardLocked, onSquareSelect }: ChessBoardProps) {
  return (
    <div className="chess-board-frame">
      <div className="chess-ranks" aria-hidden="true">
        {RANK_LABELS.map((rank) => (
          <span key={rank} className="chess-axis-label chess-axis-label--rank">
            {rank}
          </span>
        ))}
      </div>

      <section className="cardboard-board chess-cardboard" aria-label="Chess board">
        <div className="chess-grid">
          {cells.map((cell) => (
            <ChessSquare key={cell.square} cell={cell} isBoardLocked={isBoardLocked} onSquareSelect={onSquareSelect} />
          ))}
        </div>
      </section>

      <div className="chess-files" aria-hidden="true">
        {FILE_LABELS.map((file) => (
          <span key={file} className="chess-axis-label chess-axis-label--file">
            {file}
          </span>
        ))}
      </div>
    </div>
  );
}
