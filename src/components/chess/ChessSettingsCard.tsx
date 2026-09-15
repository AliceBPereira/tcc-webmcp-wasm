import { type Color } from 'chess.js';
import { CHESS_ENGINE_LEVELS, getColorName, getEngineLevelLabel, type ChessMatchSettings, type ChessMode } from '../../lib/chessGame';
import type { ChessEngineLevel } from '../../lib/chessEngine';
import { cn } from '../../lib/cn';

type ChessSettingsCardProps = {
  matchSettings: ChessMatchSettings;
  onConfigureMatch: (matchSettings: ChessMatchSettings) => void;
};

type ChoiceButtonProps = {
  label: string;
  isActive: boolean;
  onClick: () => void;
};

function ChoiceButton({ label, isActive, onClick }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      className={cn('paper-choice', isActive && 'paper-choice--active')}
      aria-pressed={isActive}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function applyMode(matchSettings: ChessMatchSettings, mode: ChessMode): ChessMatchSettings {
  return {
    ...matchSettings,
    mode,
  };
}

function applyHumanColor(matchSettings: ChessMatchSettings, humanColor: Color): ChessMatchSettings {
  return {
    ...matchSettings,
    humanColor,
  };
}

function applyLevel(matchSettings: ChessMatchSettings, engineLevel: ChessEngineLevel): ChessMatchSettings {
  return {
    ...matchSettings,
    engineLevel,
  };
}

export function ChessSettingsCard({ matchSettings, onConfigureMatch }: ChessSettingsCardProps) {
  return (
    <aside className="status-note settings-note w-full px-5 py-4">
      <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Match setup</p>

      <div className="mt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Mode</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ChoiceButton label="PVP" isActive={matchSettings.mode === 'pvp'} onClick={() => onConfigureMatch(applyMode(matchSettings, 'pvp'))} />
          <ChoiceButton
            label="Vs Computer"
            isActive={matchSettings.mode === 'vs-computer'}
            onClick={() => onConfigureMatch(applyMode(matchSettings, 'vs-computer'))}
          />
        </div>
      </div>

      {matchSettings.mode === 'vs-computer' ? (
        <>
          <div className="mt-4 border-t border-black/10 pt-4">
            <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Human side</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <ChoiceButton label="White" isActive={matchSettings.humanColor === 'w'} onClick={() => onConfigureMatch(applyHumanColor(matchSettings, 'w'))} />
              <ChoiceButton label="Black" isActive={matchSettings.humanColor === 'b'} onClick={() => onConfigureMatch(applyHumanColor(matchSettings, 'b'))} />
            </div>
          </div>

          <div className="mt-4 border-t border-black/10 pt-4">
            <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Engine level</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {CHESS_ENGINE_LEVELS.map((level) => (
                <ChoiceButton
                  key={level}
                  label={getEngineLevelLabel(level)}
                  isActive={matchSettings.engineLevel === level}
                  onClick={() => onConfigureMatch(applyLevel(matchSettings, level))}
                />
              ))}
            </div>
          </div>

          <p className="mt-4 border-t border-black/10 pt-4 text-[0.68rem] leading-relaxed text-black/65">
            You play as {getColorName(matchSettings.humanColor)}. The Rust/WASM engine replies as{' '}
            {getColorName(matchSettings.humanColor === 'w' ? 'b' : 'w')}.
          </p>
        </>
      ) : (
        <p className="mt-4 border-t border-black/10 pt-4 text-[0.68rem] leading-relaxed text-black/65">
          Two humans alternate turns on the same board.
        </p>
      )}
    </aside>
  );
}
