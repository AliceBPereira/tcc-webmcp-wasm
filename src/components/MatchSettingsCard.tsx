import { cn } from '../lib/cn';
import { useLocalWebMcpBridgeState } from '../lib/localWebMcpBridge';
import type { GameMode, Player } from '../lib/ticTacToe';

type MatchSettingsCardProps = {
  mode: GameMode;
  humanPlayer: Player;
  hasWebMcpSupport: boolean;
  onModeChange: (mode: GameMode) => void;
  onHumanPlayerChange: (player: Player) => void;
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

export function MatchSettingsCard({ mode, humanPlayer, hasWebMcpSupport, onModeChange, onHumanPlayerChange }: MatchSettingsCardProps) {
  const bridge = useLocalWebMcpBridgeState();
  const agentToolsNote =
    bridge.status === 'connected'
      ? `paired with localhost MCP bridge (127.0.0.1:${bridge.port}).`
      : hasWebMcpSupport
        ? 'available natively in this Chrome build (or pair via Local MCP).'
        : 'pair via "Local MCP" above (127.0.0.1) or use a Chrome WebMCP preview build.';

  return (
    <aside className="status-note settings-note w-full px-5 py-4">
      <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Match setup</p>

      <div className="mt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Mode</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ChoiceButton label="PVP" isActive={mode === 'pvp'} onClick={() => onModeChange('pvp')} />
          <ChoiceButton
            label="Vs Computer"
            isActive={mode === 'vs-computer'}
            onClick={() => onModeChange('vs-computer')}
          />
        </div>
      </div>

      {mode === 'vs-computer' ? (
        <div className="mt-4 border-t border-black/10 pt-4">
          <p className="text-[0.68rem] uppercase tracking-[0.16em] text-black/60">Your marker</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ChoiceButton label="Play as X" isActive={humanPlayer === 'X'} onClick={() => onHumanPlayerChange('X')} />
            <ChoiceButton label="Play as O" isActive={humanPlayer === 'O'} onClick={() => onHumanPlayerChange('O')} />
          </div>

          <p className="mt-3 text-[0.68rem] leading-relaxed text-black/65">
            {humanPlayer === 'X'
              ? 'You start first and the computer answers as O.'
              : 'The computer starts first as X and you answer as O.'}
          </p>
        </div>
      ) : (
        <p className="mt-4 border-t border-black/10 pt-4 text-[0.68rem] leading-relaxed text-black/65">
          Two humans alternate turns on the same board.
        </p>
      )}

      <p className="mt-4 border-t border-black/10 pt-4 text-[0.68rem] leading-relaxed text-black/65">
        Agent tools: {agentToolsNote}
      </p>
    </aside>
  );
}
