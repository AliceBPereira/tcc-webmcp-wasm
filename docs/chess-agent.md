# Chess Agent Integration

This project supports two modes:

- `vs-computer`: human plays against the built-in Rust/WASM engine.
- `pvp`: two humans share the same board. Optionally you can assign an `agentColor` (white|black) so the app will auto-play that side using the engine.

How it works

- Set `agentColor` in the match settings (UI or WebMCP `configure_chess_match`).
- After a human move, if `agentColor` matches the color to move and `agentCanPlay` is true, the client computes a best move using the local engine and plays it automatically.

WebMCP notes

- `get_chess_state` returns the following helpful fields for agents:
  - `turnColor`: machine-friendly color string (`white`|`black`).
  - `agentColor`: color assigned to the agent, or `null`.
  - `agentCanPlay`: whether the agent may act now.
  - `currentTurnOwner`: `computer`|`human` (for `vs-computer`) or `white`|`black` (for `pvp`).

Recommended agent behavior

- For external agents using WebMCP: poll or listen for state updates, then when `agentCanPlay === true` and `agentColor === turnColor`, call `get_chess_hint` or directly call `play_chess_move` with the chosen move.

UI testing

1. Open the Chess settings card and set Mode → `PVP`.
2. Under Agent choose `Agent: Black` (for example).
3. Play as White; Black should move automatically.

If you want, I can also add a small indicator in the board UI showing when the agent is assigned and when it will act.
