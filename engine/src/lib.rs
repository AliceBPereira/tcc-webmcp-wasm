mod ai;
mod board;

use ai::find_best_move;
use board::{Player, board_from_cells, is_draw, winner, winning_line_index};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn get_winner(cells: &[u8]) -> u8 {
    let Some(board) = board_from_cells(cells) else {
        return Player::Empty as u8;
    };

    winner(&board) as u8
}

#[wasm_bindgen]
pub fn get_winning_line_index(cells: &[u8]) -> i32 {
    let Some(board) = board_from_cells(cells) else {
        return -1;
    };

    winning_line_index(&board)
        .map(|index| index as i32)
        .unwrap_or(-1)
}

#[wasm_bindgen]
pub fn is_draw_board(cells: &[u8]) -> bool {
    let Some(board) = board_from_cells(cells) else {
        return false;
    };

    is_draw(&board)
}

#[wasm_bindgen]
pub fn best_move(cells: &[u8], ai_player: u8) -> i32 {
    let Some(board) = board_from_cells(cells) else {
        return -1;
    };

    let Some(player) = Player::from_u8(ai_player) else {
        return -1;
    };

    find_best_move(&board, player)
        .map(|index| index as i32)
        .unwrap_or(-1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_a_winner() {
        let board = [1, 1, 1, 0, 2, 0, 2, 0, 0];

        assert_eq!(get_winner(&board), 1);
        assert_eq!(get_winning_line_index(&board), 0);
        assert!(!is_draw_board(&board));
    }

    #[test]
    fn detects_a_draw() {
        let board = [1, 2, 1, 1, 2, 2, 2, 1, 1];

        assert_eq!(get_winner(&board), 0);
        assert_eq!(get_winning_line_index(&board), -1);
        assert!(is_draw_board(&board));
    }

    #[test]
    fn ai_takes_the_center_on_an_empty_board() {
        let board = [0, 0, 0, 0, 0, 0, 0, 0, 0];

        assert_eq!(best_move(&board, 1), 4);
    }

    #[test]
    fn ai_finishes_a_winning_row() {
        let board = [2, 2, 0, 1, 1, 0, 0, 0, 0];

        assert_eq!(best_move(&board, 2), 2);
    }

    #[test]
    fn ai_blocks_an_immediate_loss() {
        let board = [1, 1, 0, 0, 2, 0, 0, 0, 0];

        assert_eq!(best_move(&board, 2), 2);
    }
}
