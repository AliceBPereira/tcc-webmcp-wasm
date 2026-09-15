use crate::board::{BOARD_SIZE, Board, Player, is_draw, winner};

// This order keeps the AI perfect, but also makes its choices feel natural:
// center first, then corners, then edges.
const MOVE_ORDER: [usize; BOARD_SIZE] = [4, 0, 2, 6, 8, 1, 3, 5, 7];

pub fn find_best_move(board: &Board, ai_player: Player) -> Option<usize> {
    if ai_player == Player::Empty || winner(board) != Player::Empty || is_draw(board) {
        return None;
    }

    let mut best_score = i32::MIN;
    let mut best_move = None;

    for index in MOVE_ORDER {
        if board[index] != Player::Empty as u8 {
            continue;
        }

        let mut next_board = *board;
        next_board[index] = ai_player as u8;

        let score = minimax(&next_board, ai_player.opponent(), ai_player, 1);

        if score > best_score {
            best_score = score;
            best_move = Some(index);
        }
    }

    best_move
}

// Classic minimax:
// - if it is the AI turn, pick the highest score
// - if it is the opponent turn, pick the lowest score
// - wins found earlier are slightly better than wins found later
fn minimax(board: &Board, current_player: Player, ai_player: Player, depth: i32) -> i32 {
    let winner = winner(board);

    if winner == ai_player {
        return 10 - depth;
    }

    if winner != Player::Empty {
        return depth - 10;
    }

    if is_draw(board) {
        return 0;
    }

    if current_player == ai_player {
        let mut best_score = i32::MIN;

        for index in MOVE_ORDER {
            if board[index] != Player::Empty as u8 {
                continue;
            }

            let mut next_board = *board;
            next_board[index] = current_player as u8;

            let score = minimax(&next_board, current_player.opponent(), ai_player, depth + 1);
            best_score = best_score.max(score);
        }

        return best_score;
    }

    let mut best_score = i32::MAX;

    for index in MOVE_ORDER {
        if board[index] != Player::Empty as u8 {
            continue;
        }

        let mut next_board = *board;
        next_board[index] = current_player as u8;

        let score = minimax(&next_board, current_player.opponent(), ai_player, depth + 1);
        best_score = best_score.min(score);
    }

    best_score
}
