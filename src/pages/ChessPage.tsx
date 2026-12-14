import { FeedbackModal } from '../components/FeedbackModal';
import type { Square } from 'chess.js';
import { ChessBoard } from '../components/chess/ChessBoard';
import { ChessClockBar } from '../components/chess/ChessClockBar';
import { ChessInspectorCard } from '../components/chess/ChessInspectorCard';
import { ChessSettingsCard } from '../components/chess/ChessSettingsCard';
import { ChessStatusCard } from '../components/chess/ChessStatusCard';
import { PageShell } from '../components/PageShell';
import { PaperButton } from '../components/PaperButton';
import { useChessController } from '../hooks/useChessController';
import { useChessWebMcpTools } from '../hooks/useChessWebMcpTools';
import { isChessRoundFinished } from '../lib/chessGame';

export function ChessPage() {
  const controller = useChessController();
  useChessWebMcpTools(controller);

  const { snapshot, actions } = controller;
  const isRoundFinished = isChessRoundFinished(snapshot.status.phase);

  const feedbackTitle =
    snapshot.status.phase === 'checkmate'
      ? `${snapshot.status.winner === 'w' ? 'White' : 'Black'} wins.`
      : snapshot.status.phase === 'timeout'
        ? `${snapshot.status.winner === 'w' ? 'White' : 'Black'} wins on time.`
        : snapshot.status.phase === 'stalemate'
          ? 'Stalemate.'
          : 'Draw.';

  const feedbackDescription =
    snapshot.status.phase === 'checkmate'
      ? 'The round ended in checkmate. Play another game from the opening position, or reset the full match score.'
      : snapshot.status.phase === 'timeout'
        ? `${snapshot.status.detail} Play another game from the opening position, or reset the full match score.`
        : snapshot.status.phase === 'stalemate'
          ? 'The round ended in stalemate. Start another game from the opening setup or reset the score.'
          : `${snapshot.status.detail} Start another game from the opening setup or reset the score.`;

  return (
    <PageShell eyebrow="cardboard gambit" title="chess">
      <section className="flex w-full flex-col items-center justify-center gap-5 md:flex-row md:items-start md:gap-8">
        <div className="w-full max-w-[42rem]">
          <ChessClockBar snapshot={snapshot} onTogglePause={() => actions.toggleClockPause()} />
          <ChessBoard
            cells={snapshot.boardCells}
            isBoardLocked={
              snapshot.pendingPromotion !== null
              || snapshot.isComputerTurn
              || snapshot.clock.isPaused
              || isRoundFinished
            }
            onSquareSelect={(square: Square) => {
              actions.selectSquare(square);
            }}
          />
        </div>

        <div className="grid w-full max-w-[18rem] gap-4 md:pt-4">
          <ChessSettingsCard matchSettings={snapshot.matchSettings} onConfigureMatch={actions.configureMatch} />
          <ChessStatusCard snapshot={snapshot} />
          <ChessInspectorCard
            snapshot={snapshot}
            onPromotionSelect={actions.choosePromotion}
            onCancelPromotion={actions.cancelPromotion}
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
