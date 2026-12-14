import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { getBestMoveFromChessEngine, isChessEngineReady } from '../lib/chessEngine';
import {
  DEFAULT_CHESS_TIME_CONTROL,
  buildChessBoardCells,
  createChessPiece,
  createDefaultChessMatchSettings,
  createEmptyChessScores,
  getChessStatus,
  getChessTimeControlConfig,
  getChessTimeControlLabel,
  getColorName,
  getOpponentColor,
  getPromotionOptions,
  isChessRoundFinished,
  type ChessBoardPiece,
  type ChessMatchSettings,
  type ChessScoreState,
  type ChessStatus,
  type ChessTimeControl,
  type PromotionPiece,
} from '../lib/chessGame';

type PendingPromotion = {
  from: Square;
  to: Square;
  color: Color;
  moves: Move[];
};

export type ChessClockState = {
  timeControl: ChessTimeControl;
  initialTimeMs: number | null;
  incrementMs: number;
  whiteTimeMs: number | null;
  blackTimeMs: number | null;
  activeColor: Color | null;
  isRunning: boolean;
  isPaused: boolean;
  flaggedColor: Color | null;
  lastTickAtMs: number | null;
};

type ChessUiState = {
  matchSettings: ChessMatchSettings;
  scores: ChessScoreState;
  clock: ChessClockState;
  selectedSquare: Square | null;
  legalMoves: Move[];
  pendingPromotion: PendingPromotion | null;
  lastMove: Move | null;
};

type ControllerActionOptions = {
  flush?: boolean;
};

type ChessPlayOptions = ControllerActionOptions & {
  actor?: 'ui' | 'tool' | 'computer';
};

export type ChessMoveSummary = {
  color: Color;
  fromSquare: Square;
  toSquare: Square;
  promotion?: PromotionPiece;
  san: string;
  uci: string;
};

export type ChessLegalMove = ChessMoveSummary & {
  isCapture: boolean;
  isPromotion: boolean;
  isCastle: boolean;
  isEnPassant: boolean;
};

export type ChessMoveHint = {
  move: ChessMoveSummary;
  reasonCode: 'checkmate' | 'castle' | 'promotion' | 'capture' | 'check' | 'engine-best';
  summary: string;
};

export type ChessSnapshot = {
  fen: string;
  boardKey: string;
  moveNumber: number;
  status: ChessStatus;
  boardCells: ReturnType<typeof buildChessBoardCells>;
  matchSettings: ChessMatchSettings;
  scores: ChessScoreState;
  clock: ChessClockState;
  turn: Color;
  computerColor: Color | null;
  isComputerTurn: boolean;
  agentCanPlay: boolean;
  selectedSquare: Square | null;
  selectedPiece: ChessBoardPiece | null;
  legalMoves: ChessLegalMove[];
  lastMove: ChessMoveSummary | null;
  pendingPromotion: {
    from: Square;
    to: Square;
    color: Color;
    options: ReturnType<typeof getPromotionOptions>;
  } | null;
};

type ChessControllerSuccess<T = null> = {
  ok: true;
  message: string;
  snapshot: ChessSnapshot;
  data: T;
};

type ChessControllerFailure = {
  ok: false;
  code: string;
  message: string;
  snapshot: ChessSnapshot;
};

export type ChessControllerResult<T = null> = ChessControllerSuccess<T> | ChessControllerFailure;

export type ChessController = {
  snapshot: ChessSnapshot;
  actions: {
    cancelPromotion: () => void;
    choosePromotion: (piece: PromotionPiece) => void;
    clearBoard: (options?: ControllerActionOptions) => ChessControllerResult;
    configureMatch: (matchSettings: ChessMatchSettings, options?: ControllerActionOptions) => ChessControllerResult;
    getLegalMoves: (fromSquare: string) => ChessControllerResult<{ fromSquare: Square; legalMoves: ChessLegalMove[] }>;
    getMoveHint: () => ChessControllerResult<ChessMoveHint>;
    playMove: (moveInput: { from: string; to: string; promotion?: PromotionPiece }, options?: ChessPlayOptions) => ChessControllerResult<{ move: ChessMoveSummary }>;
    resetScore: (options?: ControllerActionOptions) => ChessControllerResult;
    selectSquare: (square: Square) => void;
    toggleClockPause: (options?: ControllerActionOptions) => ChessControllerResult;
  };
  getSnapshot: () => ChessSnapshot;
};

export function createInitialClockState(timeControl?: ChessTimeControl, now = Date.now()): ChessClockState {
  const config = getChessTimeControlConfig(timeControl);

  if (config.initialMs === null) {
    return {
      timeControl: config.id,
      initialTimeMs: null,
      incrementMs: 0,
      whiteTimeMs: null,
      blackTimeMs: null,
      activeColor: null,
      isRunning: false,
      isPaused: false,
      flaggedColor: null,
      lastTickAtMs: null,
    };
  }

  return {
    timeControl: config.id,
    initialTimeMs: config.initialMs,
    incrementMs: config.incrementMs,
    whiteTimeMs: config.initialMs,
    blackTimeMs: config.initialMs,
    activeColor: 'w',
    isRunning: true,
    isPaused: false,
    flaggedColor: null,
    lastTickAtMs: now,
  };
}

function createInitialUiState(): ChessUiState {
  const matchSettings = createDefaultChessMatchSettings();
  return {
    matchSettings,
    scores: createEmptyChessScores(),
    clock: createInitialClockState(matchSettings.timeControl),
    selectedSquare: null,
    legalMoves: [],
    pendingPromotion: null,
    lastMove: null,
  };
}

function advanceClockToNow(currentState: ChessUiState, game: Chess, now = Date.now()): ChessUiState {
  const { clock } = currentState;

  if (!clock.isRunning || clock.isPaused || clock.flaggedColor !== null || clock.initialTimeMs === null) {
    return currentState;
  }

  if (game.isCheckmate() || game.isStalemate() || game.isDraw()) {
    return {
      ...currentState,
      clock: {
        ...clock,
        activeColor: null,
        isRunning: false,
        isPaused: false,
        lastTickAtMs: null,
      },
    };
  }

  const elapsedMs = clock.lastTickAtMs !== null ? Math.max(0, now - clock.lastTickAtMs) : 0;
  if (elapsedMs <= 0) {
    return currentState;
  }

  const activeColor = game.turn();
  const currentSideMs = activeColor === 'w' ? (clock.whiteTimeMs ?? 0) : (clock.blackTimeMs ?? 0);
  const nextSideMs = Math.max(0, currentSideMs - elapsedMs);
  const nextWhiteMs = activeColor === 'w' ? nextSideMs : clock.whiteTimeMs;
  const nextBlackMs = activeColor === 'b' ? nextSideMs : clock.blackTimeMs;

  if (nextSideMs === 0) {
    const timeoutStatus = getChessStatus(game, activeColor);
    const nextScores = { ...currentState.scores };

    if (timeoutStatus.phase === 'timeout' && timeoutStatus.winner === 'w') {
      nextScores.whiteWins += 1;
    } else if (timeoutStatus.phase === 'timeout' && timeoutStatus.winner === 'b') {
      nextScores.blackWins += 1;
    } else if (timeoutStatus.phase === 'draw') {
      nextScores.draws += 1;
    }

    return {
      ...currentState,
      scores: nextScores,
      selectedSquare: null,
      legalMoves: [],
      pendingPromotion: null,
      clock: {
        ...clock,
        whiteTimeMs: nextWhiteMs,
        blackTimeMs: nextBlackMs,
        activeColor: null,
        isRunning: false,
        isPaused: false,
        flaggedColor: activeColor,
        lastTickAtMs: null,
      },
    };
  }

  return {
    ...currentState,
    clock: {
      ...clock,
      whiteTimeMs: nextWhiteMs,
      blackTimeMs: nextBlackMs,
      activeColor,
      lastTickAtMs: now,
    },
  };
}

function toUciMove(move: { from: Square; to: Square; promotion?: PromotionPiece }) {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

function serializeMove(move: Move | null): ChessMoveSummary | null {
  if (!move) {
    return null;
  }

  const promotion = move.promotion as PromotionPiece | undefined;

  return {
    color: move.color,
    fromSquare: move.from,
    toSquare: move.to,
    promotion,
    san: move.san,
    uci: toUciMove({
      from: move.from,
      to: move.to,
      promotion,
    }),
  };
}

function serializeLegalMove(move: Move): ChessLegalMove {
  const summary = serializeMove(move);

  if (!summary) {
    throw new Error('Unable to serialize a legal chess move.');
  }

  return {
    ...summary,
    isCapture: move.isCapture() || move.isEnPassant(),
    isPromotion: move.isPromotion(),
    isCastle: move.isKingsideCastle() || move.isQueensideCastle(),
    isEnPassant: move.isEnPassant(),
  };
}

function createSnapshot(game: Chess, uiState: ChessUiState): ChessSnapshot {
  const status = getChessStatus(game, uiState.clock.flaggedColor);
  const isFinished = isChessRoundFinished(status.phase);
  const isVsComputer = uiState.matchSettings.mode === 'vs-computer';
  const computerColor = isVsComputer ? getOpponentColor(uiState.matchSettings.humanColor) : null;
  const isComputerTurn = Boolean(
    isVsComputer
      && computerColor
      && computerColor === game.turn()
      && uiState.pendingPromotion === null
      && !isFinished,
  );

  // Determine if an agent is allowed to play a move. For vs-computer we keep
  // the existing behavior (agent can act when it's not the computer turn). For
  // pvp, an agent may act only if `matchSettings.agentColor` is set and it
  // matches the color to move.
  const isAgentTurnInPvp = !isVsComputer && uiState.matchSettings.agentColor && uiState.matchSettings.agentColor === game.turn();

  const agentCanPlay = Boolean(
    uiState.pendingPromotion === null
      && !isFinished
      && (
        // vs-computer: agent may act when it's not the computer's automated turn
        (isVsComputer && !isComputerTurn)
        // pvp: agent may act only when assigned to the side to move
        || isAgentTurnInPvp
      ),
  );

  return {
    fen: game.fen(),
    boardKey: game.fen(),
    moveNumber: game.moveNumber(),
    status,
    boardCells: buildChessBoardCells(game, uiState.selectedSquare, uiState.legalMoves, uiState.lastMove),
    matchSettings: uiState.matchSettings,
    scores: uiState.scores,
    clock: uiState.clock,
    turn: game.turn(),
    computerColor,
    isComputerTurn,
    agentCanPlay,
    selectedSquare: uiState.selectedSquare,
    selectedPiece: createChessPiece(uiState.selectedSquare ? game.get(uiState.selectedSquare) : null),
    legalMoves: uiState.legalMoves.map(serializeLegalMove),
    lastMove: serializeMove(uiState.lastMove),
    pendingPromotion: uiState.pendingPromotion
      ? {
          from: uiState.pendingPromotion.from,
          to: uiState.pendingPromotion.to,
          color: uiState.pendingPromotion.color,
          options: getPromotionOptions(uiState.pendingPromotion.color),
        }
      : null,
  };
}

function createSuccess<T>(snapshot: ChessSnapshot, message: string, data: T): ChessControllerSuccess<T> {
  return {
    ok: true,
    message,
    snapshot,
    data,
  };
}

function createFailure(snapshot: ChessSnapshot, code: string, message: string): ChessControllerFailure {
  return {
    ok: false,
    code,
    message,
    snapshot,
  };
}

function getHintReason(move: Move): ChessMoveHint['reasonCode'] {
  if (move.san.includes('#')) {
    return 'checkmate';
  }

  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    return 'castle';
  }

  if (move.isPromotion()) {
    return 'promotion';
  }

  if (move.isCapture() || move.isEnPassant()) {
    return 'capture';
  }

  if (move.san.includes('+')) {
    return 'check';
  }

  return 'engine-best';
}

function getHintSummary(move: Move) {
  const reason = getHintReason(move);

  switch (reason) {
    case 'checkmate':
      return `Play ${move.san} to force checkmate immediately.`;
    case 'castle':
      return `Play ${move.san} to castle and improve king safety.`;
    case 'promotion':
      return `Play ${move.san} to promote and gain a major material advantage.`;
    case 'capture':
      return `Play ${move.san} to win material or improve the position through a capture.`;
    case 'check':
      return `Play ${move.san} to give check and keep the initiative.`;
    default:
      return `Play ${move.san}; it is the strongest move found at the current engine level.`;
  }
}

export function useChessController(): ChessController {
  const gameRef = useRef(new Chess());
  const [uiState, setUiState] = useState<ChessUiState>(() => createInitialUiState());
  const uiStateRef = useRef(uiState);
  uiStateRef.current = uiState;

  const snapshot = createSnapshot(gameRef.current, uiState);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  function commitRoundState(nextState: ChessUiState, options?: ControllerActionOptions) {
    const nextSnapshot = createSnapshot(gameRef.current, nextState);
    uiStateRef.current = nextState;
    snapshotRef.current = nextSnapshot;

    const updateState = () => {
      setUiState(nextState);
    };

    if (options?.flush) {
      flushSync(updateState);
    } else {
      updateState();
    }

    return nextSnapshot;
  }

  function clearSelection(currentState: ChessUiState) {
    commitRoundState({
      ...currentState,
      selectedSquare: null,
      legalMoves: [],
      pendingPromotion: null,
    });
  }

  function applyValidatedMove(move: Move, options?: ChessPlayOptions): ChessControllerResult<{ move: ChessMoveSummary }> {
    const now = Date.now();
    const syncedState = advanceClockToNow(uiStateRef.current, gameRef.current, now);

    if (syncedState.clock.flaggedColor !== null) {
      const flaggedSnapshot = commitRoundState(syncedState, options);
      return createFailure(
        flaggedSnapshot,
        'time-expired',
        `${getColorName(syncedState.clock.flaggedColor)} ran out of time before completing the move.`,
      );
    }

    const appliedMove = gameRef.current.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });

    const nextScores = { ...syncedState.scores };
    const isBoardFinished = gameRef.current.isCheckmate() || gameRef.current.isDraw() || gameRef.current.isStalemate();

    if (gameRef.current.isCheckmate()) {
      if (appliedMove.color === 'w') {
        nextScores.whiteWins += 1;
      } else {
        nextScores.blackWins += 1;
      }
    } else if (gameRef.current.isDraw()) {
      nextScores.draws += 1;
    }

    const currentClock = syncedState.clock;
    let nextClock: ChessClockState = currentClock;

    if (currentClock.initialTimeMs !== null) {
      if (isBoardFinished) {
        nextClock = {
          ...currentClock,
          activeColor: null,
          isRunning: false,
          isPaused: false,
          lastTickAtMs: null,
        };
      } else {
        const incrementMs = currentClock.incrementMs;
        const nextWhiteMs =
          appliedMove.color === 'w' && currentClock.whiteTimeMs !== null
            ? currentClock.whiteTimeMs + incrementMs
            : currentClock.whiteTimeMs;
        const nextBlackMs =
          appliedMove.color === 'b' && currentClock.blackTimeMs !== null
            ? currentClock.blackTimeMs + incrementMs
            : currentClock.blackTimeMs;

        nextClock = {
          ...currentClock,
          whiteTimeMs: nextWhiteMs,
          blackTimeMs: nextBlackMs,
          activeColor: gameRef.current.turn(),
          isRunning: true,
          isPaused: false,
          lastTickAtMs: now,
        };
      }
    }

    const nextSnapshot = commitRoundState(
      {
        ...syncedState,
        scores: nextScores,
        clock: nextClock,
        selectedSquare: null,
        legalMoves: [],
        pendingPromotion: null,
        lastMove: appliedMove,
      },
      options,
    );

    const message = nextSnapshot.status.phase === 'checkmate'
      ? `${getColorName(appliedMove.color)} played ${appliedMove.san} and won by checkmate.`
      : nextSnapshot.status.phase === 'draw' || nextSnapshot.status.phase === 'stalemate'
        ? `${getColorName(appliedMove.color)} played ${appliedMove.san} and ended the round in a draw.`
        : `${getColorName(appliedMove.color)} played ${appliedMove.san}.`;

    return createSuccess(nextSnapshot, message, {
      move: serializeMove(appliedMove)!,
    });
  }

  function resolveLegalMove(input: { from: Square; to: Square; promotion?: PromotionPiece }) {
    const game = gameRef.current;
    const legalMoves = game.moves({ square: input.from, verbose: true });
    const moveToSquare = legalMoves.filter((move) => move.to === input.to);

    if (moveToSquare.length === 0) {
      return {
        move: null,
        requiresPromotion: false,
      };
    }

    const requiresPromotion = moveToSquare.some((move) => move.isPromotion());

    const selectedMove = moveToSquare.find((move) => (move.promotion ?? undefined) === input.promotion)
      ?? (requiresPromotion ? null : moveToSquare[0]);

    return {
      move: selectedMove,
      requiresPromotion,
    };
  }

  function clearBoard(options?: ControllerActionOptions): ChessControllerResult {
    gameRef.current.reset();

    const currentSettings = uiStateRef.current.matchSettings;
    const nextSnapshot = commitRoundState(
      {
        ...uiStateRef.current,
        clock: createInitialClockState(currentSettings.timeControl),
        selectedSquare: null,
        legalMoves: [],
        pendingPromotion: null,
        lastMove: null,
      },
      options,
    );

    return createSuccess(nextSnapshot, 'Reset the current round to the standard opening position and kept the score.', null);
  }

  function resetScore(options?: ControllerActionOptions): ChessControllerResult {
    gameRef.current.reset();

    const currentSettings = uiStateRef.current.matchSettings;
    const nextSnapshot = commitRoundState(
      {
        matchSettings: currentSettings,
        scores: createEmptyChessScores(),
        clock: createInitialClockState(currentSettings.timeControl),
        selectedSquare: null,
        legalMoves: [],
        pendingPromotion: null,
        lastMove: null,
      },
      options,
    );

    return createSuccess(nextSnapshot, 'Reset the board and cleared the chess match score.', null);
  }

  function configureMatch(matchSettings: ChessMatchSettings, options?: ControllerActionOptions): ChessControllerResult {
    gameRef.current.reset();

    const normalizedSettings: ChessMatchSettings = {
      ...matchSettings,
      timeControl: matchSettings.timeControl ?? uiStateRef.current.matchSettings.timeControl ?? DEFAULT_CHESS_TIME_CONTROL,
    };

    const nextSnapshot = commitRoundState(
      {
        ...uiStateRef.current,
        matchSettings: normalizedSettings,
        clock: createInitialClockState(normalizedSettings.timeControl),
        selectedSquare: null,
        legalMoves: [],
        pendingPromotion: null,
        lastMove: null,
      },
      options,
    );

    const timeLabel = getChessTimeControlLabel(normalizedSettings.timeControl);
    const message = normalizedSettings.mode === 'pvp'
      ? `Configured the chess match for local PVP (${timeLabel}) and restarted the round.`
      : `Configured the chess match for vs computer (${timeLabel}). The human plays as ${getColorName(normalizedSettings.humanColor)} at level ${normalizedSettings.engineLevel}.`;

    return createSuccess(nextSnapshot, message, null);
  }

  function toggleClockPause(options?: ControllerActionOptions): ChessControllerResult {
    const now = Date.now();
    const syncedState = advanceClockToNow(uiStateRef.current, gameRef.current, now);

    if (syncedState.clock.flaggedColor !== null) {
      const flaggedSnapshot = commitRoundState(syncedState, options);
      return createFailure(flaggedSnapshot, 'round-finished', 'The round has already ended on time.');
    }

    const currentSnapshot = createSnapshot(gameRef.current, syncedState);
    if (isChessRoundFinished(currentSnapshot.status.phase)) {
      return createFailure(currentSnapshot, 'round-finished', 'The round is already finished.');
    }

    if (syncedState.clock.initialTimeMs === null) {
      return createFailure(currentSnapshot, 'clock-unlimited', 'Cannot pause an unlimited time control.');
    }

    const nextPaused = !syncedState.clock.isPaused;
    const nextSnapshot = commitRoundState(
      {
        ...syncedState,
        clock: {
          ...syncedState.clock,
          isPaused: nextPaused,
          isRunning: true,
          lastTickAtMs: nextPaused ? null : now,
        },
      },
      options,
    );

    return createSuccess(
      nextSnapshot,
      nextPaused ? 'Paused the chess clock.' : 'Resumed the chess clock.',
      null,
    );
  }

  function getLegalMoves(fromSquare: string): ChessControllerResult<{ fromSquare: Square; legalMoves: ChessLegalMove[] }> {
    const syncedState = advanceClockToNow(uiStateRef.current, gameRef.current, Date.now());
    if (syncedState !== uiStateRef.current) {
      commitRoundState(syncedState);
    }
    const currentSnapshot = snapshotRef.current;
    const game = gameRef.current;
    const piece = game.get(fromSquare as Square);

    if (isChessRoundFinished(currentSnapshot.status.phase)) {
      return createFailure(currentSnapshot, 'round-finished', 'The round is already finished. Clear the board before requesting more legal moves.');
    }

    if (!piece) {
      return createFailure(currentSnapshot, 'empty-square', `The ${fromSquare.toUpperCase()} square is empty.`);
    }

    if (piece.color !== game.turn()) {
      return createFailure(
        currentSnapshot,
        'wrong-turn',
        `${fromSquare.toUpperCase()} contains a ${getColorName(piece.color)} piece, but it is ${getColorName(game.turn())} to move.`,
      );
    }

    const legalMoves = game.moves({ square: fromSquare as Square, verbose: true }).map(serializeLegalMove);

    return createSuccess(currentSnapshot, `Found ${legalMoves.length} legal moves for ${fromSquare.toUpperCase()}.`, {
      fromSquare: fromSquare as Square,
      legalMoves,
    });
  }

  function getMoveHint(): ChessControllerResult<ChessMoveHint> {
    const syncedState = advanceClockToNow(uiStateRef.current, gameRef.current, Date.now());
    if (syncedState !== uiStateRef.current) {
      commitRoundState(syncedState);
    }
    const currentSnapshot = snapshotRef.current;

    if (isChessRoundFinished(currentSnapshot.status.phase)) {
      return createFailure(currentSnapshot, 'round-finished', 'The round is already finished. Start a new round before asking for a hint.');
    }

    if (currentSnapshot.isComputerTurn) {
      return createFailure(currentSnapshot, 'computer-turn', 'Wait for the computer to finish its move before requesting a hint.');
    }

    if (!isChessEngineReady()) {
      return createFailure(currentSnapshot, 'engine-unavailable', 'The chess engine is not ready yet.');
    }

    const bestMove = getBestMoveFromChessEngine(currentSnapshot.fen, currentSnapshot.matchSettings.engineLevel);

    if (!bestMove) {
      return createFailure(currentSnapshot, 'hint-unavailable', 'The chess engine could not determine a move for this position.');
    }

    const analysisGame = new Chess(currentSnapshot.fen);
    let move: Move;

    try {
      move = analysisGame.move(bestMove);
    } catch {
      return createFailure(currentSnapshot, 'hint-unavailable', 'The engine returned a move that could not be applied to the current board.');
    }

    const hint: ChessMoveHint = {
      move: serializeMove(move)!,
      reasonCode: getHintReason(move),
      summary: getHintSummary(move),
    };

    return createSuccess(currentSnapshot, hint.summary, hint);
  }

  function playMove(
    moveInput: { from: string; to: string; promotion?: PromotionPiece },
    options: ChessPlayOptions = {},
  ): ChessControllerResult<{ move: ChessMoveSummary }> {
    const syncedState = advanceClockToNow(uiStateRef.current, gameRef.current, Date.now());
    if (syncedState !== uiStateRef.current) {
      commitRoundState(syncedState, options);
    }
    const currentSnapshot = snapshotRef.current;
    const game = gameRef.current;
    const fromSquare = moveInput.from as Square;
    const toSquare = moveInput.to as Square;
    const movingPiece = game.get(fromSquare);

    if (isChessRoundFinished(currentSnapshot.status.phase)) {
      return createFailure(currentSnapshot, 'round-finished', 'The round is already finished. Clear the board before playing again.');
    }

    if (currentSnapshot.isComputerTurn && options.actor !== 'computer') {
      return createFailure(currentSnapshot, 'computer-turn', 'Wait for the computer to finish its move before playing.');
    }

    if (!currentSnapshot.isComputerTurn && options.actor === 'computer') {
      return createFailure(currentSnapshot, 'human-turn', 'It is not the computer turn right now.');
    }

    if (!movingPiece) {
      return createFailure(currentSnapshot, 'empty-square', `The ${moveInput.from.toUpperCase()} square is empty.`);
    }

    if (movingPiece.color !== game.turn()) {
      return createFailure(
        currentSnapshot,
        'wrong-turn',
        `${moveInput.from.toUpperCase()} contains a ${getColorName(movingPiece.color)} piece, but it is ${getColorName(game.turn())} to move.`,
      );
    }

    const { move, requiresPromotion } = resolveLegalMove({
      from: fromSquare,
      to: toSquare,
      promotion: moveInput.promotion,
    });

    if (!move && requiresPromotion) {
      return createFailure(
        currentSnapshot,
        'promotion-required',
        `The move ${moveInput.from.toUpperCase()} to ${moveInput.to.toUpperCase()} requires a promotion piece: queen, rook, bishop, or knight.`,
      );
    }

    if (!move) {
      return createFailure(
        currentSnapshot,
        'illegal-move',
        `The move ${moveInput.from.toUpperCase()} to ${moveInput.to.toUpperCase()} is not legal in the current position.`,
      );
    }

    return applyValidatedMove(move, options);
  }

  function selectSquare(square: Square) {
    const game = gameRef.current;
    const currentState = advanceClockToNow(uiStateRef.current, game, Date.now());
    const currentSnapshot = createSnapshot(game, currentState);
    const status = currentSnapshot.status;

    if (currentState.clock.flaggedColor !== null) {
      commitRoundState(currentState);
      return;
    }

    if (
      currentSnapshot.isComputerTurn
      || currentState.pendingPromotion
      || isChessRoundFinished(status.phase)
    ) {
      return;
    }

    if (currentState.selectedSquare === square) {
      clearSelection(currentState);
      return;
    }

    const matchingMoves = currentState.legalMoves.filter((move) => move.to === square);

    if (matchingMoves.length > 0) {
      const promotionMoves = matchingMoves.filter((move) => move.isPromotion());

      if (promotionMoves.length > 0) {
        commitRoundState({
          ...currentState,
          pendingPromotion: {
            from: promotionMoves[0].from,
            to: promotionMoves[0].to,
            color: game.turn(),
            moves: promotionMoves,
          },
        });
        return;
      }

      playMove(
        {
          from: matchingMoves[0].from,
          to: matchingMoves[0].to,
          promotion: matchingMoves[0].promotion as PromotionPiece | undefined,
        },
        { actor: 'ui' },
      );
      return;
    }

    const piece = game.get(square);

    if (piece && piece.color === game.turn()) {
      commitRoundState({
        ...currentState,
        selectedSquare: square,
        legalMoves: game.moves({ square, verbose: true }),
        pendingPromotion: null,
      });
      return;
    }

    clearSelection(currentState);
  }

  function choosePromotion(piece: PromotionPiece) {
    const pendingPromotion = uiStateRef.current.pendingPromotion;

    if (!pendingPromotion) {
      return;
    }

    playMove(
      {
        from: pendingPromotion.from,
        to: pendingPromotion.to,
        promotion: piece,
      },
      { actor: 'ui' },
    );
  }

  function cancelPromotion() {
    const currentState = uiStateRef.current;

    if (!currentState.pendingPromotion) {
      return;
    }

    commitRoundState({
      ...currentState,
      pendingPromotion: null,
    });
  }

  useEffect(() => {
    if (!uiState.clock.isRunning || uiState.clock.isPaused || uiState.clock.flaggedColor !== null || uiState.clock.initialTimeMs === null) {
      return;
    }

    const intervalId = window.setInterval(() => {
      const nextState = advanceClockToNow(uiStateRef.current, gameRef.current, Date.now());
      if (nextState !== uiStateRef.current) {
        commitRoundState(nextState);
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    uiState.clock.isRunning,
    uiState.clock.isPaused,
    uiState.clock.flaggedColor,
    uiState.clock.initialTimeMs,
    uiState.clock.timeControl,
  ]);

  useEffect(() => {
    if (!snapshot.isComputerTurn || snapshot.clock.isPaused) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      const currentSnapshot = snapshotRef.current;

      if (!currentSnapshot.isComputerTurn || currentSnapshot.clock.isPaused) {
        return;
      }

      const bestMove = getBestMoveFromChessEngine(
        currentSnapshot.fen,
        currentSnapshot.matchSettings.engineLevel,
      );

      if (bestMove) {
        playMove(bestMove, { actor: 'computer' });
      }
    }, 260);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [snapshot.boardKey, snapshot.isComputerTurn, snapshot.clock.isPaused, snapshot.matchSettings.engineLevel]);

  // Auto-play for an assigned agent in PVP mode.
  // If `matchSettings.agentColor` is set (w|b) and equals the color to move,
  // and `agentCanPlay` is true, compute the best move via the engine and play
  // it as a `tool` actor so it bypasses the `computer` actor gating.
  useEffect(() => {
    if (!snapshot.agentCanPlay || snapshot.clock.isPaused) return;

    const agentColor = snapshot.matchSettings.agentColor;
    if (!agentColor) return;

    // agentColor is 'w' or 'b' — only act when it matches the color to move
    if (agentColor !== snapshot.turn) return;

    const timeoutId = window.setTimeout(() => {
      const currentSnapshot = snapshotRef.current;

      if (!currentSnapshot.agentCanPlay || currentSnapshot.clock.isPaused) return;

      const bestMove = getBestMoveFromChessEngine(
        currentSnapshot.fen,
        currentSnapshot.matchSettings.engineLevel,
      );

      if (bestMove) {
        playMove(bestMove, { actor: 'tool' });
      }
    }, 260);

    return () => window.clearTimeout(timeoutId);
  }, [snapshot.boardKey, snapshot.agentCanPlay, snapshot.clock.isPaused, snapshot.matchSettings.agentColor, snapshot.matchSettings.engineLevel]);

  return {
    snapshot,
    actions: {
      cancelPromotion,
      choosePromotion,
      clearBoard,
      configureMatch,
      getLegalMoves,
      getMoveHint,
      playMove,
      resetScore,
      selectSquare,
      toggleClockPause,
    },
    getSnapshot: () => {
      const syncedState = advanceClockToNow(uiStateRef.current, gameRef.current, Date.now());
      if (syncedState !== uiStateRef.current) {
        return commitRoundState(syncedState);
      }
      return snapshotRef.current;
    },
  };
}
