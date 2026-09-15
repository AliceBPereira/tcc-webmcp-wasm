pub struct SearchSettings {
    pub depth: u8,
}

pub fn settings_for_level(level: u8) -> SearchSettings {
    let normalized = level.clamp(1, 5);

    let depth = match normalized {
        1 => 1,
        2 => 2,
        3 => 3,
        4 => 4,
        _ => 5,
    };

    SearchSettings { depth }
}
