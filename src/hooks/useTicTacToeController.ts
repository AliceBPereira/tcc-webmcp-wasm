import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { getBestMoveFromWasm, getGameResultFromWasm, isWasmEngineReady } from '../lib/wasmEngine';
import {
  cellIdToIndex,
  createDefaultMatchSettings,
  createEmptyBoard,
  createEmptyScores,
  getBoardCells,
  getGameResult,
  getLegalMoveIds,
  getNextPlayer,
  getOpponent,
  indexToCellId,
  type BoardState,
  type CellId,
  type GameMode,
  type GameResult,
  type MatchSettings,
  type Player,
  type ScoreState,
} from '../lib/ticTacToe';

type MatchState = {
  board: BoardState;
  currentPlayer: Player;
  scores: ScoreState;
  matchSettings: MatchSettings;
};

type ControllerActionOptions = {
  flush?: boolean;
};

type PlayMoveOptions = ControllerActionOptions & {
  actor?: 'ui' | 'tool' | 'computer';
};

export type MoveHint = {
  cell: CellId;
  index: number;
  reasonCode: 'winning-move' | 'block-opponent' | 'take-center' | 'take-corner' | 'best-available';
  summary: string;
};

export type MatchSnapshot = {
  board: BoardState;
  boardCells: ReturnType<typeof getBoardCells>;
  boardKey: string;
  currentPlayer: Player;
  scores: ScoreState;
  matchSettings: MatchSettings;
  result: GameResult;
  isVsComputer: boolean;
  computerPlayer: Player | null;
  isComputerTurn: boolean;
  legalMoves: CellId[];
  agentCanPlay: boolean;
};

type ControllerSuccess<T = null> = {
  ok: true;
  message: string;
  snapshot: MatchSnapshot;
  data: T;
};

type ControllerFailure = {
  ok: false;
  code: string;
  message: string;
  snapshot: MatchSnapshot;
};

export type ControllerResult<T = null> = ControllerSuccess<T> | ControllerFailure;

export type TicTacToeController = {
  snapshot: MatchSnapshot;
  actions: {
    clearBoard: (options?: ControllerActionOptions) => ControllerResult;
    configureMatch: (mode: GameMode, humanPlayer: Player, options?: ControllerActionOptions) => ControllerResult;
    getMoveHint: () => ControllerResult<MoveHint>;
    playMoveAtCell: (cell: string, options?: PlayMoveOptions) => ControllerResult<{ playedCell: CellId }>;
    playMoveAtIndex: (index: number, options?: PlayMoveOptions) => ControllerResult<{ playedCell: CellId }>;
    resetScore: (options?: ControllerActionOptions) => ControllerResult;
  };
  getSnapshot: () => MatchSnapshot;
};

function createInitialState(): MatchState {
  return {
    board: createEmptyBoard(),
    currentPlayer: 'X',
    scores: createEmptyScores(),
    matchSettings: createDefaultMatchSettings(),
  };
}

function getResolvedGameResult(board: BoardState) {
  return isWasmEngineReady() ? getGameResultFromWasm(board) : getGameResult(board);
}

function createSnapshot(state: MatchState): MatchSnapshot {
  const result = getResolvedGameResult(state.board);
  const isVsComputer = state.matchSettings.mode === 'vs-computer';
  const computerPlayer = isVsComputer ? getOpponent(state.matchSettings.humanPlayer) : null;
  const roundActive = !result.winner && !result.isDraw;
  const isComputerTurn = Boolean(roundActive && isVsComputer && computerPlayer === state.currentPlayer);

  return {
    board: state.board,
    boardCells: getBoardCells(state.board),
    boardKey: state.board.map((cell) => cell ?? '-').join(''),
    currentPlayer: state.currentPlayer,
    scores: state.scores,
    matchSettings: state.matchSettings,
    result,
    isVsComputer,
    computerPlayer,
    isComputerTurn,
    legalMoves: roundActive ? getLegalMoveIds(state.board) : [],
    agentCanPlay: roundActive && !isComputerTurn,
  };
}

function createSuccess<T>(snapshot: MatchSnapshot, message: string, data: T): ControllerSuccess<T> {
  return {
    ok: true,
    message,
    snapshot,
    data,
  };
}

function createFailure(snapshot: MatchSnapshot, code: string, message: string): ControllerFailure {
  return {
    ok: false,
    code,
    message,
    snapshot,
  };
}

function isCornerIndex(index: number) {
  return index === 0 || index === 2 || index === 6 || index === 8;
}

function buildMoveHint(snapshot: MatchSnapshot): MoveHint | null {
  if (!snapshot.agentCanPlay) {
    return null;
  }

  const bestMove = getBestMoveFromWasm(snapshot.board, snapshot.currentPlayer);

  if (bestMove === null) {
    return null;
  }

  const cell = indexToCellId(bestMove);

  if (!cell) {
    return null;
  }

  const winningBoard = [...snapshot.board];
  winningBoard[bestMove] = snapshot.currentPlayer;

  if (getResolvedGameResult(winningBoard).winner === snapshot.currentPlayer) {
    return {
      cell,
      index: bestMove,
      reasonCode: 'winning-move',
      summary: `Play ${cell} to win the round immediately.`,
    };
  }

  const opponent = getOpponent(snapshot.currentPlayer);
  const threatMoves = snapshot.legalMoves
    .map((legalCell) => cellIdToIndex(legalCell))
    .filter((index): index is number => index !== null)
    .filter((index) => {
      const threatBoard = [...snapshot.board];
      threatBoard[index] = opponent;
      return getResolvedGameResult(threatBoard).winner === opponent;
    });

  if (threatMoves.length === 1 && threatMoves[0] === bestMove) {
    return {
      cell,
      index: bestMove,
      reasonCode: 'block-opponent',
      summary: `Play ${cell} to block the opponent's immediate win.`,
    };
  }

  if (bestMove === 4) {
    return {
      cell,
      index: bestMove,
      reasonCode: 'take-center',
      summary: 'Play center to control the strongest lines on the board.',
    };
  }

  if (isCornerIndex(bestMove)) {
    return {
      cell,
      index: bestMove,
      reasonCode: 'take-corner',
      summary: `Play ${cell} to control a corner and keep more winning paths open.`,
    };
  }

  return {
    cell,
    index: bestMove,
    reasonCode: 'best-available',
    summary: `Play ${cell}; it is the strongest available move in this position.`,
  };
}

export function useTicTacToeController(): TicTacToeController {
  const [state, setState] = useState<MatchState>(() => createInitialState());
  const snapshot = createSnapshot(state);

  const stateRef = useRef(state);
  const snapshotRef = useRef(snapshot);
  stateRef.current = state;
  snapshotRef.current = snapshot;

  function commit(nextState: MatchState, options?: ControllerActionOptions) {
    const nextSnapshot = createSnapshot(nextState);

    const updateState = () => {
      setState(nextState);
    };

    if (options?.flush) {
      // Tool calls should resolve after the UI has already committed the new state.
      flushSync(updateState);
    } else {
      updateState();
    }

    return nextSnapshot;
  }

  function clearBoard(options?: ControllerActionOptions): ControllerResult {
    const currentState = stateRef.current;
    const nextSnapshot = commit(
      {
        ...currentState,
        board: createEmptyBoard(),
        currentPlayer: 'X',
      },
      options,
    );

    return createSuccess(nextSnapshot, 'Cleared the current board and kept the score.', null);
  }

  function resetScore(options?: ControllerActionOptions): ControllerResult {
    const currentState = stateRef.current;
    const nextSnapshot = commit(
      {
        ...currentState,
        board: createEmptyBoard(),
        currentPlayer: 'X',
        scores: createEmptyScores(),
      },
      options,
    );

    return createSuccess(nextSnapshot, 'Reset the board and both scores.', null);
  }

  function configureMatch(mode: GameMode, humanPlayer: Player, options?: ControllerActionOptions): ControllerResult {
    const currentState = stateRef.current;
    const nextSnapshot = commit(
      {
        ...currentState,
        board: createEmptyBoard(),
        currentPlayer: 'X',
        matchSettings: {
          mode,
          humanPlayer,
        },
      },
      options,
    );

    const message =
      mode === 'pvp'
        ? 'Configured the match for PVP and restarted the round.'
        : `Configured the match for vs computer. The human plays as ${humanPlayer}. The round was restarted.`;

    return createSuccess(nextSnapshot, message, null);
  }

  function playMoveAtIndex(index: number, options: PlayMoveOptions = {}): ControllerResult<{ playedCell: CellId }> {
    const currentSnapshot = snapshotRef.current;
    const cell = indexToCellId(index);

    if (!cell) {
      return createFailure(
        currentSnapshot,
        'invalid-cell',
        `Unknown cell index. Use one of: ${currentSnapshot.legalMoves.join(', ') || 'no legal moves available'}.`,
      );
    }

    if (currentSnapshot.result.winner || currentSnapshot.result.isDraw) {
      return createFailure(currentSnapshot, 'round-finished', 'The round is already finished. Clear the board before playing again.');
    }

    if (currentSnapshot.isComputerTurn && options.actor !== 'computer') {
      return createFailure(currentSnapshot, 'computer-turn', 'Wait for the computer to finish its move before playing.');
    }

    if (!currentSnapshot.isComputerTurn && options.actor === 'computer') {
      return createFailure(currentSnapshot, 'human-turn', 'It is not the computer turn right now.');
    }

    if (currentSnapshot.board[index] !== null) {
      return createFailure(
        currentSnapshot,
        'cell-occupied',
        `The ${cell} cell is already occupied. Use one of: ${currentSnapshot.legalMoves.join(', ')}.`,
      );
    }

    const nextBoard = [...currentSnapshot.board];
    nextBoard[index] = currentSnapshot.currentPlayer;

    const nextResult = getResolvedGameResult(nextBoard);
    const currentState = stateRef.current;
    const nextState: MatchState = {
      ...currentState,
      board: nextBoard,
      currentPlayer: nextResult.winner || nextResult.isDraw ? currentState.currentPlayer : getNextPlayer(currentState.currentPlayer),
      scores:
        nextResult.winner === null
          ? currentState.scores
          : {
              ...currentState.scores,
              [currentState.currentPlayer]: currentState.scores[currentState.currentPlayer] + 1,
            },
    };

    const nextSnapshot = commit(nextState, options);

    const message = nextSnapshot.result.winner
      ? `Placed ${currentSnapshot.currentPlayer} on ${cell} and won the round.`
      : nextSnapshot.result.isDraw
        ? `Placed ${currentSnapshot.currentPlayer} on ${cell} and ended the round in a draw.`
        : `Placed ${currentSnapshot.currentPlayer} on ${cell}.`;

    return createSuccess(nextSnapshot, message, { playedCell: cell });
  }

  function playMoveAtCell(cell: string, options?: PlayMoveOptions): ControllerResult<{ playedCell: CellId }> {
    const index = cellIdToIndex(cell);

    if (index === null) {
      return createFailure(
        snapshotRef.current,
        'invalid-cell',
        `Unknown cell "${cell}". Use one of: ${getLegalMoveIds(createEmptyBoard()).join(', ')}.`,
      );
    }

    return playMoveAtIndex(index, options);
  }

  function getMoveHint(): ControllerResult<MoveHint> {
    const currentSnapshot = snapshotRef.current;
    const hint = buildMoveHint(currentSnapshot);

    if (!hint) {
      return createFailure(currentSnapshot, 'hint-unavailable', 'A hint is only available during an active human-playable turn.');
    }

    return createSuccess(currentSnapshot, hint.summary, hint);
  }

  useEffect(() => {
    const computerPlayer = snapshot.computerPlayer;

    if (!snapshot.isComputerTurn || !computerPlayer) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      const move = getBestMoveFromWasm(snapshot.board, computerPlayer);

      if (move !== null) {
        playMoveAtIndex(move, { actor: 'computer' });
      }
    }, 280);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [snapshot.boardKey, snapshot.computerPlayer, snapshot.isComputerTurn]);

  return {
    snapshot,
    actions: {
      clearBoard,
      configureMatch,
      getMoveHint,
      playMoveAtCell,
      playMoveAtIndex,
      resetScore,
    },
    getSnapshot: () => snapshotRef.current,
  };
}
