use cozy_chess::{Board, Color, Piece, Square};

const PAWN_TABLE: [i32; 64] = [
    0, 0, 0, 0, 0, 0, 0, 0, 10, 10, 10, -10, -10, 10, 10, 10, 5, 0, 0, 10, 10, 0, 0, 5, 4, 4, 6,
    12, 12, 6, 4, 4, 6, 6, 12, 18, 18, 12, 6, 6, 10, 12, 14, 18, 18, 14, 12, 10, 26, 28, 28, 30,
    30, 28, 28, 26, 0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_TABLE: [i32; 64] = [
    -24, -16, -12, -12, -12, -12, -16, -24, -16, -8, 0, 2, 2, 0, -8, -16, -12, 2, 10, 12, 12, 10,
    2, -12, -8, 6, 14, 18, 18, 14, 6, -8, -8, 4, 14, 18, 18, 14, 4, -8, -12, 2, 10, 14, 14, 10, 2,
    -12, -16, -6, 0, 4, 4, 0, -6, -16, -26, -18, -12, -10, -10, -12, -18, -26,
];

const BISHOP_TABLE: [i32; 64] = [
    -10, -6, -6, -6, -6, -6, -6, -10, -6, 4, 2, 4, 4, 2, 4, -6, -4, 6, 8, 10, 10, 8, 6, -4, -4, 8,
    10, 12, 12, 10, 8, -4, -4, 6, 10, 12, 12, 10, 6, -4, -4, 8, 8, 10, 10, 8, 8, -4, -6, 2, 0, 2,
    2, 0, 2, -6, -12, -8, -8, -8, -8, -8, -8, -12,
];

const ROOK_TABLE: [i32; 64] = [
    4, 6, 8, 10, 10, 8, 6, 4, 8, 10, 12, 14, 14, 12, 10, 8, -4, 0, 2, 4, 4, 2, 0, -4, -6, -2, 0, 2,
    2, 0, -2, -6, -6, -2, 0, 2, 2, 0, -2, -6, -6, -2, 0, 2, 2, 0, -2, -6, -6, -2, 0, 2, 2, 0, -2,
    -6, -4, 0, 2, 6, 6, 2, 0, -4,
];

const QUEEN_TABLE: [i32; 64] = [
    -10, -6, -4, -2, -2, -4, -6, -10, -6, 0, 2, 4, 4, 2, 0, -6, -4, 2, 6, 8, 8, 6, 2, -4, -2, 4, 8,
    10, 10, 8, 4, -2, -2, 4, 8, 10, 10, 8, 4, -2, -4, 2, 6, 8, 8, 6, 2, -4, -6, 0, 2, 4, 4, 2, 0,
    -6, -10, -6, -4, -2, -2, -4, -6, -10,
];

const KING_TABLE: [i32; 64] = [
    18, 24, 8, -6, -6, 8, 24, 18, 18, 18, 4, -4, -4, 4, 18, 18, -8, -10, -12, -16, -16, -12, -10,
    -8, -18, -24, -24, -28, -28, -24, -24, -18, -30, -34, -36, -40, -40, -36, -34, -30, -38, -42,
    -44, -48, -48, -44, -42, -38, -42, -46, -48, -52, -52, -48, -46, -42, -42, -44, -46, -50, -50,
    -46, -44, -42,
];

pub fn evaluate(board: &Board) -> i32 {
    let white_score = evaluate_color(board, Color::White);
    let black_score = evaluate_color(board, Color::Black);
    let mut score = white_score - black_score;

    // If the side to move is currently giving check, we add a small tactical bonus.
    if !board.checkers().is_empty() {
        if board.side_to_move() == Color::Black {
            score += 18;
        } else {
            score -= 18;
        }
    }

    // Mobility is intentionally simple: more legal choices usually means a healthier position.
    let mobility_bonus = count_legal_moves(board) as i32 * 2;

    if board.side_to_move() == Color::White {
        score + mobility_bonus
    } else {
        -score + mobility_bonus
    }
}

fn evaluate_color(board: &Board, color: Color) -> i32 {
    let mut total = 0;

    for piece in Piece::ALL {
        for square in board.colored_pieces(color, piece) {
            total += material_value(piece);
            total += piece_square_bonus(piece, square, color);
        }
    }

    total + king_safety_bonus(board, color)
}

fn count_legal_moves(board: &Board) -> usize {
    let mut total = 0;

    board.generate_moves(|moves| {
        total += moves.len();
        false
    });

    total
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

fn piece_square_bonus(piece: Piece, square: Square, color: Color) -> i32 {
    let index = square.relative_to(color) as usize;

    match piece {
        Piece::Pawn => PAWN_TABLE[index],
        Piece::Knight => KNIGHT_TABLE[index],
        Piece::Bishop => BISHOP_TABLE[index],
        Piece::Rook => ROOK_TABLE[index],
        Piece::Queen => QUEEN_TABLE[index],
        Piece::King => KING_TABLE[index],
    }
}

fn king_safety_bonus(board: &Board, color: Color) -> i32 {
    match (color, board.king(color)) {
        (Color::White, Square::G1 | Square::C1) => 28,
        (Color::Black, Square::G8 | Square::C8) => 28,
        _ => 0,
    }
}
