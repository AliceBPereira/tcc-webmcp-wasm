import {
  describeMove,
  formatChessClock,
  getChessModeLabel,
  getChessTimeControlLabel,
  getColorName,
} from '../../lib/chessGame';
import type { ChessSnapshot } from '../../hooks/useChessController';

type ChessStatusCardProps = {
  snapshot: ChessSnapshot;
};

export function ChessStatusCard({ snapshot }: ChessStatusCardProps) {
  const scoreWhite = snapshot.scores.whiteWins.toString().padStart(2, '0');
  const scoreBlack = snapshot.scores.blackWins.toString().padStart(2, '0');
  const scoreDraws = snapshot.scores.draws.toString().padStart(2, '0');
  const isTimed = snapshot.clock.initialTimeMs !== null;

  return (
    <aside className="status-note w-full px-5 py-4" aria-live="polite">
      <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Round status</p>
      <p className="mt-3 text-sm font-bold uppercase tracking-[0.08em]">{snapshot.status.headline}</p>
      <p className="mt-2 text-xs leading-relaxed text-black/70">{snapshot.status.detail}</p>

      <div className="mt-5 border-t border-black/10 pt-4 text-[0.68rem] uppercase tracking-[0.16em] text-black/60">
        <p>Mode: {getChessModeLabel(snapshot.matchSettings.mode)}</p>
        <p className="mt-1">Clock: {getChessTimeControlLabel(snapshot.matchSettings.timeControl)}</p>
        {isTimed ? (
          <p className="mt-1 tabular-nums">
            Time: W {formatChessClock(snapshot.clock.whiteTimeMs)} • B {formatChessClock(snapshot.clock.blackTimeMs)}
          </p>
        ) : null}
        <p className="mt-1">Turn: {getColorName(snapshot.turn)}</p>
        {snapshot.matchSettings.mode === 'vs-computer' ? (
          <p className="mt-2">Human: {getColorName(snapshot.matchSettings.humanColor)}</p>
        ) : null}
        <p className="mt-2 normal-case tracking-normal text-black/65">{describeMove(snapshot.lastMove)}</p>
      </div>

      <div className="mt-5 border-t border-black/10 pt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Score</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm tabular-nums">
          <div>
            <dt className="text-black/60">White wins</dt>
            <dd className="mt-1 text-lg font-bold text-[color:var(--paper-edge)]">{scoreWhite}</dd>
          </div>
          <div>
            <dt className="text-black/60">Black wins</dt>
            <dd className="mt-1 text-lg font-bold text-[color:var(--chess-black-ink)]">{scoreBlack}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-black/60">Draws: {scoreDraws}</p>
      </div>
    </aside>
  );
}
