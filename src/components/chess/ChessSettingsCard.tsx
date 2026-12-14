import { type Color } from 'chess.js';
import {
  CHESS_ENGINE_LEVELS,
  CHESS_TIME_CONTROLS,
  DEFAULT_CHESS_TIME_CONTROL,
  getChessTimeControlConfig,
  getColorName,
  getEngineLevelLabel,
  type ChessMatchSettings,
  type ChessMode,
  type ChessTimeControl,
} from '../../lib/chessGame';
import type { ChessEngineLevel } from '../../lib/chessEngine';
import { cn } from '../../lib/cn';
import { useLocalWebMcpBridgeState } from '../../lib/localWebMcpBridge';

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

function applyAgentColor(matchSettings: ChessMatchSettings, agentColor: Color | null): ChessMatchSettings {
  return {
    ...matchSettings,
    agentColor,
  };
}

function applyTimeControl(matchSettings: ChessMatchSettings, timeControl: ChessTimeControl): ChessMatchSettings {
  return {
    ...matchSettings,
    timeControl,
  };
}

export function ChessSettingsCard({ matchSettings, onConfigureMatch }: ChessSettingsCardProps) {
  const bridge = useLocalWebMcpBridgeState();
  const activeTimeControl = matchSettings.timeControl ?? DEFAULT_CHESS_TIME_CONTROL;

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

      <div className="mt-4 border-t border-black/10 pt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Time control</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {CHESS_TIME_CONTROLS.map((preset) => {
            const config = getChessTimeControlConfig(preset);
            return (
              <ChoiceButton
                key={preset}
                label={config.id === 'unlimited' ? '∞ Free' : config.label}
                isActive={activeTimeControl === preset}
                onClick={() => onConfigureMatch(applyTimeControl(matchSettings, preset))}
              />
            );
          })}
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
        <>
          <div className="mt-4 border-t border-black/10 pt-4">
            <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Agent (optional)</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <ChoiceButton
                label="None"
                isActive={!matchSettings.agentColor}
                onClick={() => onConfigureMatch(applyAgentColor(matchSettings, null))}
              />
              <ChoiceButton
                label="Agent: White"
                isActive={matchSettings.agentColor === 'w'}
                onClick={() => onConfigureMatch(applyAgentColor(matchSettings, 'w'))}
              />
              <ChoiceButton
                label="Agent: Black"
                isActive={matchSettings.agentColor === 'b'}
                onClick={() => onConfigureMatch(applyAgentColor(matchSettings, 'b'))}
              />
            </div>
          </div>

          <p className="mt-4 border-t border-black/10 pt-4 text-[0.68rem] leading-relaxed text-black/65">
            Two humans alternate turns on the same board. Keep Agent on None when playing against Antigravity via Local MCP; setting Agent: White/Black enables built-in WASM auto-play.
          </p>
        </>
      )}

      <p className="mt-4 border-t border-black/10 pt-4 text-[0.68rem] leading-relaxed text-black/65">
        Local MCP:{' '}
        {bridge.status === 'connected'
          ? `paired on 127.0.0.1:${bridge.port}.`
          : 'click "Local MCP" in the top bar to pair your browser tab.'}
      </p>
    </aside>
  );
}
