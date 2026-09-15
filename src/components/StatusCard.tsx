import { getOpponent, type GameMode, type GameResult, type Player, type ScoreState } from '../lib/ticTacToe';

type StatusCardProps = {
  currentPlayer: Player;
  result: GameResult;
  scores: ScoreState;
  mode: GameMode;
  humanPlayer: Player;
  isComputerTurn: boolean;
};

function getWinnerLabel(winner: Player, mode: GameMode, humanPlayer: Player) {
  if (mode === 'pvp') {
    return `Winner: Player ${winner}`;
  }

  return winner === humanPlayer ? `Winner: You (${winner})` : `Winner: Computer (${winner})`;
}

function getTurnLabel(currentPlayer: Player, mode: GameMode, humanPlayer: Player, isComputerTurn: boolean) {
  if (mode === 'pvp') {
    return `Turn: Player ${currentPlayer}`;
  }

  if (isComputerTurn) {
    return `Turn: Computer (${currentPlayer})`;
  }

  return `Turn: You (${humanPlayer})`;
}

function getScoreLabel(player: Player, mode: GameMode, humanPlayer: Player) {
  if (mode === 'pvp') {
    return `Player ${player}`;
  }

  return player === humanPlayer ? `${player} • You` : `${player} • CPU`;
}

export function StatusCard({ currentPlayer, result, scores, mode, humanPlayer, isComputerTurn }: StatusCardProps) {
  const computerPlayer = getOpponent(humanPlayer);

  const headline = result.winner
    ? getWinnerLabel(result.winner, mode, humanPlayer)
    : result.isDraw
      ? 'Draw game'
      : getTurnLabel(currentPlayer, mode, humanPlayer, isComputerTurn);

  const detail = result.winner
    ? 'Clear the board to start another round.'
    : result.isDraw
      ? 'No more empty spaces on the cardboard.'
      : mode === 'vs-computer' && isComputerTurn
        ? 'The computer is evaluating the board in Rust/WASM.'
        : mode === 'vs-computer'
          ? `You are playing as ${humanPlayer}. The computer is ${computerPlayer}.`
          : 'Choose any empty cutout to place your marker.';

  return (
    <aside className="status-note w-full px-5 py-4" aria-live="polite">
      <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Round status</p>
      <p className="mt-3 text-sm font-bold uppercase tracking-[0.08em]">{headline}</p>
      <p className="mt-2 text-xs leading-relaxed text-black/70">{detail}</p>

      <div className="mt-5 border-t border-black/10 pt-4 text-[0.68rem] uppercase tracking-[0.16em] text-black/60">
        <p>Mode: {mode === 'pvp' ? 'PVP' : 'Vs Computer'}</p>
      </div>

      <div className="mt-5 border-t border-black/10 pt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-black/60">Score</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm tabular-nums">
          <div>
            <dt className="text-black/60">{getScoreLabel('X', mode, humanPlayer)}</dt>
            <dd className="mt-1 text-lg font-bold text-[color:var(--marker-x)]">{scores.X.toString().padStart(2, '0')}</dd>
          </div>
          <div>
            <dt className="text-black/60">{getScoreLabel('O', mode, humanPlayer)}</dt>
            <dd className="mt-1 text-lg font-bold text-[color:var(--marker-o)]">{scores.O.toString().padStart(2, '0')}</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}
