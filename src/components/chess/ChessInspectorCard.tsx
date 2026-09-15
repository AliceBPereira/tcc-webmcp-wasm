import type { PromotionPiece } from '../../lib/chessGame';
import { formatMoveTargets } from '../../lib/chessGame';
import type { ChessSnapshot } from '../../hooks/useChessController';
import { cn } from '../../lib/cn';

type ChessInspectorCardProps = {
  snapshot: ChessSnapshot;
  onPromotionSelect: (piece: PromotionPiece) => void;
  onCancelPromotion: () => void;
};

export function ChessInspectorCard({ snapshot, onPromotionSelect, onCancelPromotion }: ChessInspectorCardProps) {
  if (snapshot.isComputerTurn && snapshot.computerColor) {
    return (
      <aside className="status-note settings-note w-full px-5 py-4">
        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Engine turn</p>
        <p className="mt-3 text-xs leading-relaxed text-black/70">
          The Rust/WASM engine is choosing a move for {snapshot.computerColor === 'w' ? 'White' : 'Black'}.
        </p>
      </aside>
    );
  }

  if (snapshot.pendingPromotion) {
    return (
      <aside className="status-note settings-note w-full px-5 py-4">
        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Promotion</p>
        <p className="mt-3 text-xs leading-relaxed text-black/70">
          Choose the piece for the pawn arriving on {snapshot.pendingPromotion.to.toUpperCase()}.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {snapshot.pendingPromotion.options.map((option) => (
            <button
              key={option.type}
              type="button"
              className={cn('paper-choice promotion-choice', option.color === 'w' ? 'promotion-choice--white' : 'promotion-choice--black')}
              onClick={() => onPromotionSelect(option.type as PromotionPiece)}
            >
              <span className="promotion-glyph" aria-hidden="true">
                {option.glyph}
              </span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>

        <button type="button" className="paper-button paper-button--secondary mt-4 min-h-11 w-full px-4 py-3 text-sm font-semibold uppercase tracking-[0.14em]" onClick={onCancelPromotion}>
          Cancel
        </button>
      </aside>
    );
  }

  if (snapshot.selectedSquare && snapshot.selectedPiece) {
    return (
      <aside className="status-note settings-note w-full px-5 py-4">
        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Selection</p>
        <p className="mt-3 text-sm font-bold uppercase tracking-[0.08em]">
          {snapshot.selectedPiece.label} on {snapshot.selectedSquare.toUpperCase()}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-black/70">
          Legal moves: {formatMoveTargets(snapshot.legalMoves) || 'None'}.
        </p>
      </aside>
    );
  }

  return (
    <aside className="status-note settings-note w-full px-5 py-4">
      <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">How to play</p>
      <p className="mt-3 text-xs leading-relaxed text-black/70">
        White starts. Click a piece to reveal every legal destination, then click one highlighted square to move it.
      </p>
    </aside>
  );
}
