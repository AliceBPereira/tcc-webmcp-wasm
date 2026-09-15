mod evaluation;
mod levels;
mod search;

use cozy_chess::{util::display_uci_move, Board};
use levels::settings_for_level;
use search::find_best_move;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn best_move(fen: &str, level: u8) -> String {
    let Ok(board) = fen.parse::<Board>() else {
        return String::new();
    };

    let settings = settings_for_level(level);
    let Some(best_move) = find_best_move(&board, settings.depth) else {
        return String::new();
    };

    display_uci_move(&board, best_move).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use cozy_chess::{util::parse_uci_move, Board};

    #[test]
    fn returns_a_legal_move_in_the_start_position() {
        let fen = Board::default().to_string();
        let board: Board = fen.parse().unwrap();
        let uci = best_move(&fen, 2);
        let mv = parse_uci_move(&board, &uci).unwrap();

        assert!(board.is_legal(mv));
    }

    #[test]
    fn finds_fools_mate() {
        let fen = "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2";

        assert_eq!(best_move(fen, 3), "d8h4");
    }

    #[test]
    fn returns_empty_string_for_invalid_fen() {
        assert_eq!(best_move("invalid fen", 3), "");
    }

    #[test]
    fn supports_legal_castling_output() {
        let fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
        let board: Board = fen.parse().unwrap();
        let uci = best_move(fen, 1);
        let mv = parse_uci_move(&board, &uci).unwrap();

        assert!(board.is_legal(mv));
    }
}
