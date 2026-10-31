# Cardboard Games Local WebMCP Bridge Guidelines

When interacting with the Tic-Tac-Toe (`/`) or Chess (`/chess`) games via the `cardboard-games-webmcp` MCP server:

1. Call `get_bridge_status` first if you are unsure whether a browser tab is paired. If `browserConnected` is `false`, instruct the user to run `npm run mcp:bridge` (or `npm run mcp:token`) in a terminal, click **Local MCP** in the game's top navigation bar, and paste the pairing token.
2. Check or switch the active game route using `get_active_game` and `switch_active_game` (`"tic-tac-toe"` or `"chess"`).
3. When playing Chess as an external MCP agent against the human user, configure `mode: "pvp"` and leave `agentColor` omitted (`null` / `None` in the UI) so the built-in Rust/WASM auto-play does not automatically play your turn.
