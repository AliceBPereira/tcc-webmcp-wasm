pub const BOARD_SIZE: usize = 9;
pub const WINNING_LINES: [[usize; 3]; 8] = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
];

pub type Board = [u8; BOARD_SIZE];

#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Player {
    Empty = 0,
    X = 1,
    O = 2,
}

impl Player {
    pub fn from_u8(value: u8) -> Option<Self> {
        match value {
            0 => Some(Self::Empty),
            1 => Some(Self::X),
            2 => Some(Self::O),
            _ => None,
        }
    }

    pub fn opponent(self) -> Self {
        match self {
            Self::X => Self::O,
            Self::O => Self::X,
            Self::Empty => Self::Empty,
        }
    }
}

// Convert the JavaScript board into a fixed-size Rust board.
//
// We keep the validation explicit so the code is easy to read:
// - the board must always have exactly 9 cells
// - each cell must be 0, 1 or 2
pub fn board_from_cells(cells: &[u8]) -> Option<Board> {
    if cells.len() != BOARD_SIZE {
        return None;
    }

    let mut board = [0; BOARD_SIZE];

    for (index, cell) in cells.iter().enumerate() {
        Player::from_u8(*cell)?;
        board[index] = *cell;
    }

    Some(board)
}

pub fn winner(board: &Board) -> Player {
    for line in WINNING_LINES {
        let [first, second, third] = line;
        let value = board[first];

        if value != Player::Empty as u8 && value == board[second] && value == board[third] {
            return Player::from_u8(value).unwrap_or(Player::Empty);
        }
    }

    Player::Empty
}

pub fn winning_line_index(board: &Board) -> Option<usize> {
    for (index, line) in WINNING_LINES.iter().enumerate() {
        let [first, second, third] = *line;
        let value = board[first];

        if value != Player::Empty as u8 && value == board[second] && value == board[third] {
            return Some(index);
        }
    }

    None
}

pub fn is_draw(board: &Board) -> bool {
    winner(board) == Player::Empty && board.iter().all(|cell| *cell != Player::Empty as u8)
}
