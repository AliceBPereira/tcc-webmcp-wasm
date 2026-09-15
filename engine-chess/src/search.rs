use crate::evaluation::evaluate;
use cozy_chess::{Board, GameStatus, Move, Piece};

const NEG_INF: i32 = -1_000_000;
const MATE_SCORE: i32 = 100_000;

#[derive(Clone, Copy)]
struct ScoredMove {
    mv: Move,
    score: i32,
}

pub fn find_best_move(board: &Board, depth: u8) -> Option<Move> {
    if depth == 0 {
        return None;
    }

    let mut candidates = generate_scored_moves(board);

    if candidates.is_empty() {
        return None;
    }

    candidates.sort_by(|left, right| right.score.cmp(&left.score));

    let mut best_move = candidates[0].mv;
    let mut best_score = NEG_INF;
    let mut alpha = NEG_INF;
    let beta = -NEG_INF;

    for candidate in candidates {
        let mut next_board = board.clone();
        next_board.play_unchecked(candidate.mv);

        let score = -negamax(&next_board, depth.saturating_sub(1), 1, -beta, -alpha);

        if score > best_score {
            best_score = score;
            best_move = candidate.mv;
        }

        alpha = alpha.max(score);
    }

    Some(best_move)
}

fn negamax(board: &Board, depth: u8, ply: i32, mut alpha: i32, beta: i32) -> i32 {
    match board.status() {
        GameStatus::Won => return -MATE_SCORE + ply,
        GameStatus::Drawn => return 0,
        GameStatus::Ongoing => {}
    }

    if depth == 0 {
        return evaluate(board);
    }

    let mut candidates = generate_scored_moves(board);

    if candidates.is_empty() {
        return evaluate(board);
    }

    candidates.sort_by(|left, right| right.score.cmp(&left.score));

    let mut best_score = NEG_INF;

    for candidate in candidates {
        let mut next_board = board.clone();
        next_board.play_unchecked(candidate.mv);

        let score = -negamax(&next_board, depth - 1, ply + 1, -beta, -alpha);
        best_score = best_score.max(score);
        alpha = alpha.max(score);

        if alpha >= beta {
            break;
        }
    }

    best_score
}

fn generate_scored_moves(board: &Board) -> Vec<ScoredMove> {
    let mut moves = Vec::new();

    board.generate_moves(|piece_moves| {
        for mv in piece_moves {
            moves.push(ScoredMove {
                mv,
                score: score_move(board, mv),
            });
        }

        false
    });

    moves
}

fn score_move(board: &Board, mv: Move) -> i32 {
    let mut score = 0;

    if let Some(promotion) = mv.promotion {
        score += 800 + material_value(promotion);
    }

    if let Some(captured) = captured_piece(board, mv) {
        let attacker = board.piece_on(mv.from).unwrap_or(Piece::Pawn);
        score += 10_000 + material_value(captured) - (material_value(attacker) / 10);
    }

    if is_castle(board, mv) {
        score += 90;
    }

    let mut next_board = board.clone();
    next_board.play_unchecked(mv);

    if !next_board.checkers().is_empty() {
        score += 120;
    }

    score + center_bonus(mv)
}

fn captured_piece(board: &Board, mv: Move) -> Option<Piece> {
    if let Some(piece) = board.piece_on(mv.to) {
        return Some(piece);
    }

    if board.piece_on(mv.from) == Some(Piece::Pawn)
        && board.en_passant().is_some()
        && mv.from.file() != mv.to.file()
    {
        return Some(Piece::Pawn);
    }

    None
}

fn is_castle(board: &Board, mv: Move) -> bool {
    board.piece_on(mv.from) == Some(Piece::King)
        && board.piece_on(mv.to) == Some(Piece::Rook)
        && board.color_on(mv.from) == board.color_on(mv.to)
}

fn center_bonus(mv: Move) -> i32 {
    match mv.to.to_string().as_str() {
        "d4" | "e4" | "d5" | "e5" => 30,
        "c3" | "d3" | "e3" | "f3" | "c4" | "f4" | "c5" | "f5" | "c6" | "d6" | "e6" | "f6" => 12,
        _ => 0,
    }
}

fn material_value(piece: Piece) -> i32 {
    match piece {
        Piece::Pawn => 100,
        Piece::Knight => 320,
        Piece::Bishop => 330,
        Piece::Rook => 500,
        Piece::Queen => 900,
        Piece::King => 0,
    }
}
