import { FeedbackModal } from '../components/FeedbackModal';
import { GameBoard } from '../components/GameBoard';
import { MatchSettingsCard } from '../components/MatchSettingsCard';
import { PageShell } from '../components/PageShell';
import { PaperButton } from '../components/PaperButton';
import { StatusCard } from '../components/StatusCard';
import { useTicTacToeController } from '../hooks/useTicTacToeController';
import { useWebMcpTools } from '../hooks/useWebMcpTools';

export function TicTacToePage() {
  const controller = useTicTacToeController();
  const isWebMcpSupported = useWebMcpTools(controller);
  const { snapshot, actions } = controller;
  const isRoundFinished = Boolean(snapshot.result.winner) || snapshot.result.isDraw;

  const feedbackTitle = snapshot.result.winner
    ? `Player ${snapshot.result.winner} wins.`
    : 'Draw game.';

  const feedbackDescription = snapshot.result.winner
    ? 'The round is over. Play again to keep the score, or reset everything to start fresh.'
    : 'No more empty cells. Play another round or reset the score and board.';

  return (
    <PageShell eyebrow="cardboard edition" title="tic-tac-toe">
      <section className="flex w-full flex-col items-center justify-center gap-5 md:flex-row md:items-start md:gap-8">
        <div className="w-full max-w-[24rem]">
          <GameBoard
            board={snapshot.board}
            winningLine={snapshot.result.winningLine}
            isBoardLocked={Boolean(snapshot.result.winner) || snapshot.result.isDraw || snapshot.isComputerTurn}
            onCellSelect={(index) => {
              actions.playMoveAtIndex(index, { actor: 'ui' });
            }}
          />
        </div>

        <div className="grid w-full max-w-[18rem] gap-4 md:pt-4">
          <MatchSettingsCard
            mode={snapshot.matchSettings.mode}
            humanPlayer={snapshot.matchSettings.humanPlayer}
            hasWebMcpSupport={isWebMcpSupported}
            onModeChange={(mode) => {
              actions.configureMatch(mode, snapshot.matchSettings.humanPlayer);
            }}
            onHumanPlayerChange={(player) => {
              actions.configureMatch(snapshot.matchSettings.mode, player);
            }}
          />

          <StatusCard
            currentPlayer={snapshot.currentPlayer}
            result={snapshot.result}
            scores={snapshot.scores}
            mode={snapshot.matchSettings.mode}
            humanPlayer={snapshot.matchSettings.humanPlayer}
            isComputerTurn={snapshot.isComputerTurn}
          />
        </div>
      </section>

      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <PaperButton onClick={() => actions.clearBoard()}>Clear board</PaperButton>
        <PaperButton variant="secondary" onClick={() => actions.resetScore()}>
          Reset score
        </PaperButton>
      </div>

      <FeedbackModal
        isOpen={isRoundFinished}
        eyebrow="round finished"
        title={feedbackTitle}
        description={feedbackDescription}
        primaryLabel="Play again"
        secondaryLabel="Reset score"
        onPrimaryAction={() => actions.clearBoard()}
        onSecondaryAction={() => actions.resetScore()}
      />
    </PageShell>
  );
}
