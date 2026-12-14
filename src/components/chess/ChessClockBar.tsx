import type { Color } from 'chess.js';
import type { ChessSnapshot } from '../../hooks/useChessController';
import {
  formatChessClock,
  getChessTimeControlConfig,
  getEngineLevelLabel,
  isChessRoundFinished,
  isCriticalChessTime,
  isLowChessTime,
} from '../../lib/chessGame';
import { cn } from '../../lib/cn';

type ChessClockBarProps = {
  snapshot: ChessSnapshot;
  onTogglePause: () => void;
};

function getSideRoleLabel(snapshot: ChessSnapshot, color: Color): string {
  const { matchSettings } = snapshot;

  if (matchSettings.mode === 'vs-computer') {
    if (matchSettings.humanColor === color) {
      return 'You';
    }
    return `Engine (${getEngineLevelLabel(matchSettings.engineLevel)})`;
  }

  if (matchSettings.agentColor === color) {
    return 'WASM Agent';
  }

  return color === 'w' ? 'Player 1' : 'Player 2';
}

export function ChessClockBar({ snapshot, onTogglePause }: ChessClockBarProps) {
  const { clock, status, matchSettings } = snapshot;
  const config = getChessTimeControlConfig(matchSettings.timeControl);
  const isUnlimited = config.initialMs === null;
  const isRoundFinished = isChessRoundFinished(status.phase);

  const renderClockFace = (color: Color) => {
    const timeMs = color === 'w' ? clock.whiteTimeMs : clock.blackTimeMs;
    const isTurnSide = !isUnlimited && !isRoundFinished && clock.activeColor === color;
    const isActive = isTurnSide && !clock.isPaused;
    const isPausedTurn = isTurnSide && clock.isPaused;
    const isFlagged = clock.flaggedColor === color;
    const isLow = !isUnlimited && !isFlagged && isLowChessTime(timeMs);
    const isCritical = !isUnlimited && !isFlagged && isCriticalChessTime(timeMs);
    const label = color === 'w' ? 'White' : 'Black';
    const glyph = color === 'w' ? '♔' : '♚';
    const roleLabel = getSideRoleLabel(snapshot, color);
    const progressPercent =
      !isUnlimited && clock.initialTimeMs && timeMs !== null
        ? Math.max(0, Math.min(100, (timeMs / clock.initialTimeMs) * 100))
        : 100;

    return (
      <div
        key={color}
        className={cn(
          'chess-clock-unit',
          isTurnSide ? 'chess-clock-unit--up' : 'chess-clock-unit--down',
        )}
      >
        <div
          className={cn(
            'chess-clock-plunger',
            isTurnSide ? 'chess-clock-plunger--up' : 'chess-clock-plunger--down',
            isActive && 'chess-clock-plunger--active',
          )}
          aria-hidden="true"
        >
          <span className="chess-clock-plunger-stem" />
          <span className="chess-clock-plunger-cap" />
        </div>

        <div
          className={cn(
            'chess-clock-face',
            color === 'w' ? 'chess-clock-face--white' : 'chess-clock-face--black',
            isActive && 'chess-clock-face--active',
            isPausedTurn && 'chess-clock-face--paused',
            isLow && 'chess-clock-face--low',
            isCritical && 'chess-clock-face--critical',
            isFlagged && 'chess-clock-face--flagged',
          )}
          aria-label={`${label} clock: ${formatChessClock(timeMs)}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-base leading-none" aria-hidden="true">
                {glyph}
              </span>
              <span className="text-[0.7rem] font-bold uppercase tracking-[0.14em]">{label}</span>
              <span className="text-[0.62rem] uppercase tracking-[0.1em] opacity-65">• {roleLabel}</span>
            </div>

            {isFlagged ? (
              <span className="chess-clock-badge chess-clock-badge--flagged">⚑ Flagged</span>
            ) : isActive ? (
              <span className="chess-clock-badge chess-clock-badge--active">
                <span className="chess-clock-dot" aria-hidden="true" />
                Ticking
              </span>
            ) : isPausedTurn ? (
              <span className="chess-clock-badge">Paused</span>
            ) : !isUnlimited && !isRoundFinished ? (
              <span className="chess-clock-badge opacity-60">Standby</span>
            ) : null}
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="chess-clock-digits tabular-nums">{formatChessClock(timeMs)}</span>
            {!isUnlimited && config.incrementMs > 0 ? (
              <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] opacity-70">
                +{config.incrementMs / 1000}s
              </span>
            ) : null}
          </div>

          {!isUnlimited ? (
            <div className="chess-clock-progress" aria-hidden="true">
              <div
                className={cn(
                  'chess-clock-progress-fill',
                  isActive && 'chess-clock-progress-fill--active',
                  isLow && 'chess-clock-progress-fill--low',
                  isCritical && 'chess-clock-progress-fill--critical',
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <section className="chess-clock-bar mb-4" aria-label="Chess match clocks">
      <div className="chess-clock-header">
        <div className="flex items-center gap-2">
          <span className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-black/65">
            Clock • {config.label} ({config.category})
          </span>
          {!isUnlimited && config.incrementMs > 0 ? (
            <span className="rounded bg-black/8 px-1.5 py-0.5 font-mono text-[0.62rem] font-bold uppercase tracking-[0.1em] text-black/70">
              Fischer +{config.incrementMs / 1000}s/move
            </span>
          ) : null}
        </div>

        {!isUnlimited && !isRoundFinished ? (
          <button
            type="button"
            className="chess-clock-pause-btn"
            onClick={onTogglePause}
            aria-pressed={clock.isPaused}
          >
            {clock.isPaused ? 'Resume clock' : 'Pause clock'}
          </button>
        ) : null}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3">
        {renderClockFace('w')}
        {renderClockFace('b')}
      </div>
    </section>
  );
}
