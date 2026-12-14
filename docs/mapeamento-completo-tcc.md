# Mapeamento Técnico Completo do TCC: Jogos Web com WebAssembly (Rust) e WebMCP

Este documento mapeia em detalhes toda a engenharia, decisões arquiteturais, ferramentas, algoritmos em **Rust/WebAssembly** e a camada de integração com agentes de IA via **WebMCP** desenvolvidos neste projeto de TCC.

---

## 1. Visão Geral e Linha Evolutiva do Projeto

O projeto foi concebido com uma metodologia incremental em duas fases:

1. **Fase 1 — Jogo da Velha (Prova de Conceito / Validação Arquitetural):**
   Construído inicialmente para validar a viabilidade técnica de unir uma interface reativa moderna (**React 19 + TypeScript**) a um motor compilado em **Rust para WebAssembly (WASM)** e expor o estado e ações da página para agentes de IA através da especificação experimental **WebMCP** (`navigator.modelContext` / `document.modelContext`).
2. **Fase 2 — Jogo de Xadrez (Projeto Principal do TCC):**
   Uma vez provado que o padrão **UI → Controller (Hook) → Engine WASM + Registro WebMCP** funcionava sem acoplamento e sem necessidade de *screen scraping* (leitura visual da tela por visão computacional ou raspagem de DOM), a arquitetura foi escalada para um problema de alta complexidade: o **Xadrez completo**. No Xadrez, o uso de Rust/WASM deixa de ser apenas estrutural e passa a entregar **desempenho computacional real** na árvore de busca de jogadas (*Negamax com poda Alpha-Beta*), além de exigir modelagem de estados complexos (notação FEN, roque, *en passant*, promoção de peões, xeque-mate, afogamento, relógio Fischer com controle de tempo e insuficiência material).

```mermaid
flowchart TB
    subgraph Browser["Navegador Web (Aplicação Cliente)"]
        UI["Camada Visual (React 19 + Tailwind CSS v4)<br/>TicTacToePage.tsx | ChessPage.tsx"]
        CTRL["Camada de Controle (Custom Hooks)<br/>useTicTacToeController.ts | useChessController.ts"]
        RULES_TS["Regras & Estado em TS<br/>ticTacToe.ts | chessGame.ts (chess.js)"]
        WASM_BRIDGE["Ponte TS ↔ WASM<br/>wasmEngine.ts | chessEngine.ts"]
        WASM_RUST["Motores em Rust (WebAssembly)<br/>engine/ (Minimax) | engine-chess/ (Negamax + Alpha-Beta)"]
        WEBMCP_HOOKS["Camada WebMCP (Exposição de Tools)<br/>useWebMcpTools.ts | useChessWebMcpTools.ts"]
    end

    subgraph Agents["Ecossistema de Agentes de IA"]
        CHROME_MCP["API Nativa Chrome WebMCP<br/>(navigator.modelContext)"]
        LOCAL_WS["Local WebMCP Bridge (ws://127.0.0.1:4318)<br/>localWebMcpBridge.ts ↔ webmcp-bridge.mjs"]
        AGY["Agentes Externos via MCP (stdio)<br/>Antigravity / LLMs (Qwen Modelfile)"]
    end

    UI <-->|"Eventos & Snapshot"| CTRL
    CTRL <-->|"Validação de Regras"| RULES_TS
    CTRL <-->|"Cálculo de IA / Dicas"| WASM_BRIDGE
    WASM_BRIDGE <-->|"FFI Binária (wasm-bindgen)"| WASM_RUST
    WEBMCP_HOOKS <-->|"flushSync + getSnapshot()"| CTRL
    WEBMCP_HOOKS -->|"registerTool()"| CHROME_MCP
    WEBMCP_HOOKS -->|"registerLocalBridgeTool()"| LOCAL_WS
    LOCAL_WS <-->|"JSON-RPC 2.0"| AGY
```

---

## 2. Ferramentas e Tecnologias Utilizadas (e Por Que Foram Escolhidas)

| Tecnologia / Ferramenta | Versão | Onde é usada | Por que foi escolhida no TCC? |
| :--- | :--- | :--- | :--- |
| **React 19 + TypeScript 6** | `^19.2.5` / `^6.0.2` | Toda a camada `src/` | Garante tipagem estática rigorosa entre os contratos de estado do jogo, os schemas JSON das tools do WebMCP e os retornos dos módulos WebAssembly. O recurso `flushSync` do React DOM foi decisivo para sincronizar a renderização visual com respostas síncronas às tools de IA. |
| **Vite 8 + `vite-plugin-wasm`** | `^8.0.8` / `^3.6.0` | [vite.config.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/vite.config.ts) | Bundler moderno com suporte nativo a ES Modules e carregamento direto dos binários `.wasm` gerados pelo `wasm-pack` sem configurações complexas de Webpack. |
| **Tailwind CSS v4** | `^4.2.2` | [index.css](file:///c:/Users/alici/Downloads/tic-tac-toe/src/index.css) e componentes | Estilização utilitária combinada com variáveis CSS customizadas para criar a identidade visual *Cardboard / Paper Edition* (textura de papelão, peças e sombras táteis). |
| **Rust (Edition 2024)** | Cargo / `rustc` | `engine/` e `engine-chess/` | Linguagem de sistemas sem *Garbage Collector*, com custo zero de abstração e excelente suporte ao target `wasm32-unknown-unknown`. Ideal para algoritmos intensivos em CPU como árvores de busca de jogos. |
| **`wasm-bindgen` & `wasm-pack`** | `0.2.105` / `^0.14.0` | [build-wasm.mjs](file:///c:/Users/alici/Downloads/tic-tac-toe/scripts/build-wasm.mjs) | Automatiza a geração da ponte FFI (*Foreign Function Interface*) entre Rust e JavaScript/TypeScript, gerando arquivos `.wasm`, wrappers `.js` e definições de tipo `.d.ts`. |
| **`cozy-chess` (Crate Rust)** | `0.3.4` | [engine-chess/Cargo.toml](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/Cargo.toml) | Biblioteca de geração de movimentos de xadrez baseada em *Bitboards* em Rust. É extremamente rápida, leve e totalmente compatível com WebAssembly (sem dependências de sistema operacional), permitindo gerar milhares de movimentos legais por milissegundo dentro da busca *Negamax*. |
| **`chess.js` (Biblioteca TS)** | `^1.4.0` | [chessGame.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/chessGame.ts) e [useChessController.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useChessController.ts) | Utilizada no frontend para gerenciar o ciclo de vida oficial da partida na UI (histórico de lances em notação algébrica SAN, detecção de repetição tripla, regra dos 50 lances, geração de FEN e destaque de casas legais ao clicar). |
| **WebMCP (Imperative API)** | Experimental Chrome 146+ | [webmcp.d.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/src/types/webmcp.d.ts) | Permite que a própria página web publique ferramentas estruturadas (com JSON Schema) diretamente para o navegador, eliminando a fragilidade de agentes baseados em captura de tela ou seletores CSS. |
| **Vitest + Cargo Test** | `^4.1.4` | Testes automatizados | `vitest` valida as regras de negócio, relógio e ponte MCP em TypeScript ([chessGame.test.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/chessGame.test.ts), [ticTacToe.test.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/ticTacToe.test.ts)), enquanto `cargo test` ([test-rust.mjs](file:///c:/Users/alici/Downloads/tic-tac-toe/scripts/test-rust.mjs)) testa os motores em Rust isoladamente. |

---

## 3. Fase 1: O Jogo da Velha (Validação do Conceito)

O Jogo da Velha foi construído como laboratório para estabelecer o padrão arquitetural do projeto.

### 3.1. Modelagem e Interoperabilidade (`src/lib/ticTacToe.ts` e `src/lib/wasmEngine.ts`)
- No TypeScript ([ticTacToe.ts](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/ticTacToe.ts)), o tabuleiro possui 9 posições identificadas tanto por índice (`0..8`) quanto por nomes semânticos amigáveis para LLMs (`top-left`, `top-center`, `center`, etc. em [`CELL_IDS`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/ticTacToe.ts#L12-L22)).
- Para cruzar a fronteira JavaScript → WebAssembly com sobrecarga mínima de serialização, a função [`boardToEngineCells`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/ticTacToe.ts#L124-L138) converte o array de strings (`'X' | 'O' | null`) em um buffer binado tipado `Uint8Array` de 9 bytes:
  - `0` = Casa vazia (`Empty`)
  - `1` = Jogador `X`
  - `2` = Jogador `O`

### 3.2. Motor Rust do Jogo da Velha (`engine/`)
- **[board.rs](file:///c:/Users/alici/Downloads/tic-tac-toe/engine/src/board.rs):** Recebe o slice `&[u8]` vindo do JS, valida se possui exatamente 9 células e verifica as 8 linhas de vitória possíveis (`WINNING_LINES`) ou condição de empate.
- **[ai.rs](file:///c:/Users/alici/Downloads/tic-tac-toe/engine/src/ai.rs):** Implementa o algoritmo **Minimax clássico** completo ([`minimax`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine/src/ai.rs#L38-L86)).
  - **Pontuação:** Vitória da IA retorna `10 - depth` (prefere vencer no menor número de turnos possível); derrota retorna `depth - 10` (prolonga a resistência); empate retorna `0`.
  - **Heurística de ordenação (`MOVE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7]`):** Avalia primeiro o centro (`4`), depois os cantos (`0, 2, 6, 8`) e por último as bordas, tornando o jogo da IA natural e perfeito (invencível).
- **[lib.rs](file:///c:/Users/alici/Downloads/tic-tac-toe/engine/src/lib.rs):** Exporta 4 funções com `#[wasm_bindgen]`: `get_winner`, `get_winning_line_index`, `is_draw_board` e `best_move`.

### 3.3. Controller e Dicas Semânticas (`useTicTacToeController.ts`)
- O hook [`useTicTacToeController`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useTicTacToeController.ts#L222-L418) centraliza todo o estado da partida e expõe `snapshot` e `actions`.
- Na função [`buildMoveHint`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useTicTacToeController.ts#L148-L220), o controller consulta a melhor jogada no motor Rust/WASM e **traduz o índice numérico em uma explicação tática para humanos e agentes**:
  - Verifica se a jogada vence imediatamente (`winning-move`), se bloqueia vitória iminente do adversário (`block-opponent`), se domina o centro (`take-center`) ou um canto (`take-corner`).

---

## 4. Fase 2: O Jogo de Xadrez (Projeto Principal — Detalhamento Profundo)

O módulo de Xadrez é o núcleo principal do TCC. Ele foi projetado com separação estrita de responsabilidades entre **regras de partida/relógio no cliente**, **motor de busca heurística em Rust/WASM** e **controle por agentes via WebMCP**.

```mermaid
sequenceDiagram
    participant Actor as Jogador (UI) ou Agente (WebMCP)
    participant Ctrl as useChessController.ts
    participant ChessJS as chess.js + chessGame.ts
    participant Bridge as chessEngine.ts
    participant RustWasm as engine-chess (Rust/WASM)

    Actor->>Ctrl: playMove({ from: "e2", to: "e4" })
    Ctrl->>Ctrl: advanceClockToNow() (Atualiza relógio e checa timeout)
    Ctrl->>ChessJS: resolveLegalMove() & game.move()
    ChessJS-->>Ctrl: Novo FEN, status (xeque, mate, empate)
    Ctrl->>Ctrl: commitRoundState() (flushSync se vier de Tool)
    
    alt Modo "vs-computer" (ou "pvp" com agentColor ativo)
        Ctrl->>Bridge: getBestMoveFromChessEngine(fen, engineLevel)
        Bridge->>RustWasm: best_move(fen, level)
        RustWasm->>RustWasm: Parse FEN (cozy_chess::Board)
        RustWasm->>RustWasm: find_best_move() -> Negamax + Alpha-Beta + Move Ordering
        RustWasm-->>Bridge: Lance em formato UCI (ex: "g8f6" ou "e7e8q")
        Bridge-->>Ctrl: { from: "g8", to: "f6", promotion?: ... }
        Ctrl->>ChessJS: Aplica lance do motor e atualiza relógio/placar
    end
```

### 4.1. Arquitetura do Motor de Xadrez em Rust/WebAssembly (`engine-chess/`)

Ao contrário do Jogo da Velha (cujo espaço de estados tem apenas $3^9 = 19.683$ configurações), o Xadrez possui um fator de ramificação médio de ~35 jogadas por turno, tornando impossível percorrer a árvore até o fim. Por isso, o motor em `engine-chess/` implementa técnicas clássicas de Inteligência Artificial para jogos:

#### 1. Interface Binária e Protocolo FEN/UCI ([`engine-chess/src/lib.rs`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/lib.rs))
- A função exportada [`best_move(fen: &str, level: u8) -> String`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/lib.rs#L10-L22) recebe o estado completo do tabuleiro através da string **FEN (*Forsyth-Edwards Notation*)**, que codifica em uma única linha: posição das 64 casas, de quem é a vez, direitos de roque (`KQkq`), casa de captura *en passant*, relógio de meio-movimento (regra dos 50 lances) e número do lance.
- O motor reconstrói os *bitboards* com `fen.parse::<Board>()` da crate `cozy_chess`, calcula o melhor movimento e o devolve no padrão **UCI (*Universal Chess Interface*)**, como `"e2e4"`, `"e1g1"` (roque) ou `"a7a8q"` (promoção para dama).

#### 2. Níveis de Dificuldade Escaláveis ([`engine-chess/src/levels.rs`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/levels.rs))
- A função [`settings_for_level(level: u8)`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/levels.rs#L5-L17) normaliza o nível de `1` a `5` (Beginner, Easy, Medium, Hard, Expert) e mapeia diretamente para a profundidade de busca (`depth` de 1 a 5 *plies* / meio-movimentos).

#### 3. Busca Negamax com Poda Alpha-Beta ([`engine-chess/src/search.rs`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/search.rs))
- **Por que Negamax?** O algoritmo [`negamax`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/search.rs#L48-L83) é uma simplificação matemática elegante do Minimax para jogos de soma zero: em vez de escrever um bloco `max` para as Brancas e um bloco `min` para as Pretas, ambos maximizam a pontuação da perspectiva do jogador da vez, invertendo o sinal na chamada recursiva:
  $$\text{score} = -\text{negamax}(\text{next\_board}, \text{depth} - 1, \text{ply} + 1, -\beta, -\alpha)$$
- **Poda Alpha-Beta (`if alpha >= beta { break; }`):** Corta ramos inteiros da árvore de busca quando descobre que o oponente já possui uma refutação melhor em outra variante, reduzindo drasticamente o número de nós visitados sem alterar o resultado ótimo.
- **Tratamento de Xeque-Mate e Distância até o Mate (`ply`):**
  Quando `board.status()` é `GameStatus::Won` (o jogador da vez levou xeque-mate), a função retorna `-MATE_SCORE + ply` (`-100_000 + ply`). Somar o `ply` garante que o motor **sempre prefira dar o xeque-mate mais rápido possível** (ex: descobre o Mate do Louco `d8h4` imediatamente, validado pelo teste unitário `finds_fools_mate`).
- **Ordenação de Movimentos (*Move Ordering* — [`score_move`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/search.rs#L102-L126)):**
  A eficiência da poda Alpha-Beta depende de avaliar os melhores lances primeiro. Antes de expandir os nós filhos, `generate_scored_moves` ordena os lances candidatos usando heurísticas táticas rápidas:
  1. **Captura de peças (Inspirada em MVV-LVA — *Most Valuable Victim, Least Valuable Attacker*):** Soma `10_000 + valor(capturada) - valor(atacante)/10`. Assim, capturar uma Dama com um Peão é testado no topo absoluto da lista. Também detecta capturas *en passant* ([`captured_piece`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/search.rs#L128-L141)).
  2. **Promoção de Peão:** Bônus de `800 + material_value(promotion)`.
  3. **Movimentos que dão Xeque:** Simula o lance e verifica `!next_board.checkers().is_empty()`, adicionando `+120`.
  4. **Roque (`is_castle`):** Bônus de `+90`.
  5. **Domínio do Centro (`center_bonus`):** `+30` para casas centrais (`d4, e4, d5, e5`) e `+12` para o centro expandido (`c3..f6`).

#### 4. Função de Avaliação Estática Posicional ([`engine-chess/src/evaluation.rs`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/evaluation.rs))
Quando a busca atinge `depth == 0`, a função [`evaluate(board: &Board) -> i32`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/evaluation.rs#L40-L62) calcula quem está melhor em centésimos de peão (*centipawns*):
1. **Balanço Material ([`material_value`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/evaluation.rs#L88-L97)):**
   - Peão (`Pawn`) = `100`
   - Cavalo (`Knight`) = `320`
   - Bispo (`Bishop`) = `330` (ligeiramente superior ao cavalo para valorizar o par de bispos em posições abertas)
   - Torre (`Rook`) = `500`
   - Dama (`Queen`) = `900`
2. **Tabelas Peça-Casa (*Piece-Square Tables / PST* — [`piece_square_bonus`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/evaluation.rs#L99-L110)):**
   Matrizes de 64 posições (`PAWN_TABLE`, `KNIGHT_TABLE`, `BISHOP_TABLE`, `ROOK_TABLE`, `QUEEN_TABLE`, `KING_TABLE`) espelhadas automaticamente para cada cor via `square.relative_to(color)`:
   - Incentivam peões a avançarem no centro e na 7ª fileira;
   - Penalizam cavalos nas bordas (`-24` nos cantos) e premiam cavalos centralizados (`+18`);
   - Incentivam o Rei a permanecer protegido nas alas (`g1/c1` ou `g8/c8`) e penalizam exposição no centro do tabuleiro.
3. **Segurança do Rei ([`king_safety_bonus`](file:///c:/Users/alici/Downloads/tic-tac-toe/engine-chess/src/evaluation.rs#L112-L118)):** Adiciona `+28` pontos extras se o Rei estiver nas casas típicas de roque (`G1`/`C1` para Brancas, `G8`/`C8` para Pretas).
4. **Bônus Tático de Xeque e Mobilidade:** Adiciona bônus se o lado adversário estiver em xeque (`18` pontos) e soma `+2` pontos por cada lance legal disponível (`count_legal_moves(board) * 2`), recompensando posições ativas e evitando sufocamento das próprias peças.

---

### 4.2. Regras, Relógio Fischer e Controle de Estado no Frontend (`chessGame.ts` e `useChessController.ts`)

Enquanto o motor Rust foca em encontrar o melhor lance, o frontend gerencia toda a experiência e regras oficiais de torneio da FIDE:

1. **Modos de Jogo e Auto-Play de Agente:**
   - `vs-computer`: O humano escolhe jogar de Brancas ou Pretas e enfrenta o motor Rust/WASM em um dos 5 níveis.
   - `pvp`: Dois jogadores no mesmo tabuleiro — ou **Humano vs. Agente Externo (via WebMCP)** — ou ainda com a opção `agentColor` (`Agent: White` / `Agent: Black`), onde o próprio app aciona o motor automaticamente para jogar por aquele lado ([`useChessController.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useChessController.ts#L968-L997)).
2. **Sistema de Relógio com Incremento Fischer (`CHESS_TIME_CONTROLS`):**
   - Suporta 9 controles de tempo divididos em **Bullet** (`1+0`, `2+1`), **Blitz** (`3+0`, `3+2`, `5+0`, `5+3`), **Rapid** (`10+0`, `15+10`) e **Unlimited** (`∞ Free`).
   - O relógio roda com precisão de milissegundos via `advanceClockToNow` (atualizado a cada `100ms` e também antes de qualquer ação de UI ou tool WebMCP). Quando resta menos de 20 segundos, a formatação muda automaticamente para exibir décimos de segundo (`00:19.8`).
   - Ao concluir um lance válido, o jogador recebe o incremento Fischer configurado (`+incrementMs`).
3. **Regra Oficial de Queda de Seta vs. Material Insuficiente ([`hasSufficientMatingMaterial`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/chessGame.ts#L200-L257)):**
   - Se o tempo de um jogador chega a zero (`flaggedColor`), o sistema não declara derrota cegamente: ele verifica se o oponente possui material suficiente para dar xeque-mate (pelo menos 1 peão, torre ou dama; ou bispo + cavalo; ou par de bispos de casas de cores opostas; ou 3 cavalos). Se o oponente tiver apenas o Rei (ou Rei + 1 Cavalo/Bispo), a partida é declarada **Empate por timeout contra material insuficiente**, seguindo a regra oficial da FIDE!
4. **Fluxo de Promoção de Peão e Movimentos Especiais:**
   - Na UI, quando um peão alcança a 8ª/1ª fileira, o controller entra no estado `pendingPromotion`, bloqueia o tabuleiro e exibe no [`ChessInspectorCard.tsx`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/components/chess/ChessInspectorCard.tsx#L24-L53) os botões para escolher Dama (`♕`), Torre (`♖`), Bispo (`♗`) ou Cavalo (`♘`).
   - Já via WebMCP (`play_chess_move`), o agente passa diretamente `{ fromSquare: "e7", toSquare: "e8", promotion: "queen" }`.
5. **Sistema Inteligente de Dicas de Xadrez ([`getMoveHint`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useChessController.ts#L714-L755)):**
   - Pede o melhor lance ao motor Rust/WASM, aplica-o em uma instância temporária de análise (`new Chess(currentSnapshot.fen)`) e classifica o motivo tático em 6 categorias (`checkmate`, `castle`, `promotion`, `capture`, `check`, `engine-best`) com uma frase explicativa em linguagem natural.

---

## 5. Como Funciona o WebAssembly no Projeto (Pipeline Ponta a Ponta)

O ciclo de vida do WebAssembly foi automatizado para funcionar de forma transparente tanto em desenvolvimento quanto em produção:

1. **Compilação Automatizada ([`scripts/build-wasm.mjs`](file:///c:/Users/alici/Downloads/tic-tac-toe/scripts/build-wasm.mjs)):**
   - Os hooks `predev`, `prebuild` e `pretest` do [`package.json`](file:///c:/Users/alici/Downloads/tic-tac-toe/package.json#L7-L14) executam `node ./scripts/build-wasm.mjs`.
   - Esse script invoca o `wasm-pack build <dir> --target bundler --out-dir pkg --out-name <name>` para as pastas `engine` e `engine-chess`.
2. **Artefatos Gerados (`pkg/`):**
   - `*_bg.wasm`: O binário WebAssembly puro compilado a partir do Rust.
   - `*_bg.js` e `*.js`: O código *glue* JavaScript gerado pelo `wasm-bindgen` que gerencia a memória linear do WebAssembly (`WebAssembly.Memory`), codificando strings UTF-8 (como o FEN no xadrez) e slices (`Uint8Array` no jogo da velha) para ponteiros na memória do WASM e lendo o resultado de volta.
   - `*.d.ts`: Assinaturas TypeScript geradas automaticamente.
3. **Consumo no Frontend ([`wasmEngine.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/wasmEngine.ts) e [`chessEngine.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/lib/chessEngine.ts)):**
   - O plugin `vite-plugin-wasm` permite importar as funções diretamente como módulos ES padrão (`import { best_move } from '../../engine-chess/pkg/chess_engine.js'`).

---

## 6. Como Funciona o WebMCP no Projeto (Arquitetura Dupla)

Um dos maiores diferenciais técnicos deste TCC é que a camada **WebMCP** foi implementada com **arquitetura dupla**: ela funciona tanto na **API experimental nativa do Google Chrome** quanto através de uma **Ponte Local Segura via WebSocket (`Local WebMCP Bridge`)** para agentes externos (como o Antigravity ou agentes MCP via terminal).

```mermaid
flowchart LR
    subgraph ReactApp["Hooks de Registro (useWebMcpTools / useChessWebMcpTools)"]
        REG["Definição Única das Tools<br/>(Nome, Descrição, JSON Schema,Annotations, execute)"]
    end

    subgraph Target1["Canal 1: Chrome Nativo (In-Browser)"]
        MC["navigator.modelContext / document.modelContext<br/>.registerTool(tool, { signal })"]
        EXT["Extensão Model Context Tool Inspector /<br/>Agente Nativo do Chrome (Flag Chrome 146+)"]
        MC --> EXT
    end

    subgraph Target2["Canal 2: Localhost WebMCP Bridge (Out-of-Browser)"]
        LB["registerLocalBridgeTool(tool)<br/>(src/lib/localWebMcpBridge.ts)"]
        WS["WebSocket Loopback<br/>ws://127.0.0.1:4318/ws"]
        DAEMON["Daemon Node.js<br/>(scripts/webmcp-bridge.mjs)"]
        STDIO["Cliente MCP (JSON-RPC stdio)<br/>Antigravity / Claude / LLMs"]
        LB <--> WS <--> DAEMON <--> STDIO
    end

    REG --> MC
    REG --> LB
```

### 6.1. Por Que a API Imperativa do WebMCP Foi Escolhida?
A especificação do WebMCP propõe duas abordagens: *Declarativa* (anotar tags `<form>` no HTML) e *Imperativa* (registrar ferramentas via JavaScript com `registerTool`).
Neste projeto, a **API Imperativa** foi escolhida porque:
- Jogos de tabuleiro interativos em React não são formulários estáticos;
- As ações exigem validação em tempo real contra o estado atual da partida (ex: verificar se é o turno correto, se a casa está ocupada ou se o peão exige promoção);
- Permite retornar objetos JSON ricos contendo o `gameState` atualizado imediatamente após cada jogada.

### 6.2. Decisões de Engenharia Críticas nos Hooks WebMCP ([`useWebMcpTools.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useWebMcpTools.ts) e [`useChessWebMcpTools.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useChessWebMcpTools.ts))

1. **Padrão Global Registry (`__ticTacToeWebMcpRegistry` e `__chessWebMcpRegistry`):**
   - **Problema real resolvido durante o TCC:** Inicialmente, se o `useEffect` re-registrasse as tools no Chrome a cada mudança de estado do React (ou no duplo mount do `React.StrictMode`), a implementação experimental do Chrome lançava `DOMException: InvalidStateError: Duplicate tool name`, derrubando a árvore de componentes React.
   - **Solução:** As tools são registradas **uma única vez** na sessão. A referência mutável do `controller` atual é salva em um objeto global (`globalThis.__chessWebMcpRegistry.controller = controller`), e cada chamada de tool consulta `controller.getSnapshot()` em tempo de execução para ler sempre o estado mais fresco sem precisar re-registrar a tool.
2. **Sincronização Imediata da UI com `flushSync`:**
   - Quando um agente chama `play_move` ou `play_chess_move`, o controller executa a atualização de estado do React dentro de `flushSync(...)` ([`useChessController.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useChessController.ts#L442-L446)). Isso força o React a atualizar o DOM imediatamente **antes** da função `execute()` da tool retornar o JSON ao agente, garantindo que a tela que o usuário está vendo nunca fique atrasada em relação ao agente.
3. **Erros Estruturados em vez de Exceções (`ok: false`):**
   - Se uma IA tentar fazer um lance ilegal (ex: mover peça adversária, jogar na vez do computador ou esquecer de informar a peça de promoção), a tool **não lança uma exceção não tratada**. Ela retorna um objeto estruturado `{ ok: false, code: "illegal-move", message: "...", gameState: {...} }`. Isso permite que o LLM leia o erro, inspecione o `gameState` atual e corrija sua jogada autonomamente na próxima chamada (*Self-Correction Loop*).

### 6.3. Catálogo Completo das 16 Tools Expostas pelo Projeto

#### A. Tools de Navegação e Ponte (`localWebMcpBridge.ts` / `webmcp-bridge.mjs`)
| Nome da Tool | Tipo | Função |
| :--- | :--- | :--- |
| `get_bridge_status` | Leitura | Informa se há uma aba do navegador pareada via WebSocket local, qual rota está aberta (`/`, `/chess`, `/slides`) e quais tools estão ativas. |
| `get_active_game` | Leitura | Retorna qual jogo está ativo na aba atual (`tic-tac-toe` ou `chess`) e a lista de tools montadas. |
| `switch_active_game` | Ação | Navega instantaneamente a aba do navegador entre `/` (`tic-tac-toe`) e `/chess` (`chess`) usando o React Router sincronizado com `flushSync`, já devolvendo o `gameState` do novo jogo. |

#### B. Tools do Jogo da Velha ([`useWebMcpTools.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useWebMcpTools.ts))
| Nome da Tool | Parâmetros (`inputSchema`) | O que faz e o que retorna |
| :--- | :--- | :--- |
| `get_game_state` | `{}` | Retorna o estado completo: `mode`, `humanPlayer`, `currentPlayer`, `currentTurnOwner`, `agentCanPlay`, `winner`, `isDraw`, `winningLine`, `legalMoves` e `scores`. |
| `configure_match` | `{ mode: "pvp"\|"vs-computer", humanPlayer: "X"\|"O" }` | Configura o modo de jogo e marcador humano, reiniciando a rodada e mantendo o placar. |
| `play_move` | `{ cell: "top-left" \| ... \| "bottom-right" }` | Realiza a jogada na casa indicada e retorna `playedCell` + `gameState` atualizado. |
| `get_move_hint` | `{}` | Consulta o motor Rust/WASM (`best_move`) e retorna `{ recommendedCell, reasonCode, explanation }` sem alterar o tabuleiro. |
| `clear_board` | `{}` | Limpa o tabuleiro para uma nova rodada mantendo o placar acumulado. |
| `reset_score` | `{}` | Limpa o tabuleiro e zera o placar de `X` e `O`. |

#### C. Tools do Jogo de Xadrez ([`useChessWebMcpTools.ts`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/hooks/useChessWebMcpTools.ts))
| Nome da Tool | Parâmetros (`inputSchema`) | O que faz e o que retorna |
| :--- | :--- | :--- |
| `get_chess_state` | `{}` | Retorna a radiografia completa da partida: `fen`, `turn`, `turnColor`, `currentTurnOwner`, `agentCanPlay`, `phase` (`active`, `check`, `checkmate`, `stalemate`, `draw`, `timeout`), `clock` completo (tempos em ms e formatados), `lastMove`, `pendingPromotion`, array das 64 casas (`board`) e `scores`. |
| `configure_chess_match` | `{ mode, humanColor, engineLevel (1..5), agentColor?, timeControl? }` | Configura modo (`pvp`/`vs-computer`), cor humana (`white`/`black`), nível do motor Rust (`1..5`), cor opcional de agente e controle de tempo (`1+0` até `unlimited`). |
| `get_legal_moves` | `{ fromSquare: "a1".."h8" }` | Lista todos os lances legais para a peça na casa de origem, detalhando `san`, `uci`, `isCapture`, `isPromotion`, `isCastle` e `isEnPassant`. |
| `play_chess_move` | `{ fromSquare, toSquare, promotion?: "queen"\|"rook"\|"bishop"\|"knight" }` | Executa um lance legal de xadrez no tabuleiro e retorna `playedMove` (`san`, `uci`, etc.) + `gameState`. |
| `get_chess_hint` | `{}` | Invoca o motor Rust/WASM no nível atual e retorna o melhor lance (`fromSquare`, `toSquare`, `san`, `uci`) junto com `reasonCode` e explicação tática. |
| `clear_chess_board` | `{}` | Reinicia o tabuleiro para a posição inicial padrão e reseta os relógios, mantendo o placar. |
| `reset_chess_score` | `{}` | Reinicia o tabuleiro, relógios e zera contadores de vitórias das Brancas, Pretas e empates. |

### 6.4. Segurança e Funcionamento da Ponte Local (`localWebMcpBridge.ts` + `webmcp-bridge.mjs`)
Para permitir que agentes locais (como o Antigravity via plugin em [`.agents/plugins/cardboard-games-webmcp`](file:///c:/Users/alici/Downloads/tic-tac-toe/.agents/plugins/cardboard-games-webmcp/plugin.json)) controlem a aba do navegador mesmo quando o app está hospedado estaticamente na Vercel, foi criada uma ponte loopback de alta segurança:
1. **Opt-in Explícito:** A página nunca abre conexão sozinha; o usuário clica no botão **Local MCP** no topo da interface ([`LocalMcpPopup.tsx`](file:///c:/Users/alici/Downloads/tic-tac-toe/src/components/LocalMcpPopup.tsx)) e cola o token de pareamento.
2. **Trava em Loopback (`127.0.0.1`):** O cliente WebSocket só conecta em `ws://127.0.0.1:<port>/ws` e o servidor Node.js ([`scripts/webmcp-bridge.mjs`](file:///c:/Users/alici/Downloads/tic-tac-toe/scripts/webmcp-bridge.mjs)) faz bind exclusivo em `127.0.0.1`, impedindo exposição na rede local/Wi-Fi.
3. **Autenticação Criptográfica em Primeiro Frame:** Usa um token aleatório de 192 bits verificado com `crypto.timingSafeEqual` enviado na primeira mensagem pós-abertura do WebSocket (nunca na URL), com proteção de `Origin` (anti-CSWSH) e allowlist estrita das 16 tools (zero uso de `eval`).

---

## 7. Mapa Completo de Arquivos do Repositório

```text
tic-tac-toe/
├── engine/                          # Motor Rust/WASM do Jogo da Velha (Fase 1)
│   ├── Cargo.toml                   # Configuração do crate tic_tac_toe_engine
│   └── src/
│       ├── board.rs                 # Representação [u8; 9], validação e detecção de vitória/empate
│       ├── ai.rs                    # Algoritmo Minimax clássico invencível com ordenação de casas
│       └── lib.rs                   # Exports #[wasm_bindgen] para o TypeScript
│
├── engine-chess/                    # Motor Rust/WASM do Jogo de Xadrez (Fase 2 - Principal)
│   ├── Cargo.toml                   # Crate chess_engine (usa cozy-chess + wasm-bindgen)
│   └── src/
│       ├── levels.rs                # Mapeamento de níveis 1..5 para profundidade de busca (depth)
│       ├── evaluation.rs            # Avaliação material, Piece-Square Tables (PST), rei e mobilidade
│       ├── search.rs                # Negamax com poda Alpha-Beta e ordenação MVV-LVA / tática
│       └── lib.rs                   # Export #[wasm_bindgen] best_move(fen, level) -> UCI string
│
├── scripts/                         # Automação de Build, Testes e Ponte MCP
│   ├── build-wasm.mjs               # Compila engine/ e engine-chess/ via wasm-pack
│   ├── test-rust.mjs                # Executa cargo test em ambos os motores Rust
│   └── webmcp-bridge.mjs            # Servidor/Daemon MCP (stdio + HTTP IPC + WebSocket 127.0.0.1)
│
├── src/                             # Aplicação Frontend (React 19 + TypeScript + Tailwind v4)
│   ├── App.tsx                      # Roteamento principal (/, /chess, /slides) + Sync da ponte MCP
│   ├── types/
│   │   └── webmcp.d.ts              # Tipagens da API experimental navigator/document.modelContext
│   ├── lib/
│   │   ├── ticTacToe.ts             # Regras, tipos e conversores binários do Jogo da Velha
│   │   ├── wasmEngine.ts            # Wrapper TS para o pacote WASM do Jogo da Velha
│   │   ├── chessGame.ts             # Regras FIDE, relógio Fischer, material insuficiente e células
│   │   ├── chessEngine.ts           # Wrapper TS (FEN -> UCI) para o pacote WASM de Xadrez
│   │   └── localWebMcpBridge.ts     # Cliente WebSocket loopback e roteador local de tools MCP
│   ├── hooks/
│   │   ├── useTicTacToeController.ts# Controller de estado, IA e dicas do Jogo da Velha
│   │   ├── useWebMcpTools.ts        # Registro das 6 tools WebMCP do Jogo da Velha
│   │   ├── useChessController.ts    # Controller de estado, relógio, promoção, IA e dicas do Xadrez
│   │   └── useChessWebMcpTools.ts   # Registro das 7 tools WebMCP do Xadrez
│   ├── components/
│   │   ├── AppNav.tsx               # Barra superior de navegação e botão do popup Local MCP
│   │   ├── LocalMcpPopup.tsx        # Interface de pareamento seguro com 127.0.0.1
│   │   ├── GameBoard.tsx / GameCell.tsx / MatchSettingsCard.tsx / StatusCard.tsx
│   │   └── chess/                   # Componentes dedicados do Xadrez
│   │       ├── ChessBoard.tsx       # Tabuleiro 8x8 com coordenadas A-H e 1-8
│   │       ├── ChessSquare.tsx      # Casa individual com destaques de seleção, captura e xeque
│   │       ├── ChessClockBar.tsx    # Relógio duplo estilo analógico/digital com pino e barra
│   │       ├── ChessSettingsCard.tsx# Configuração de modo, tempo, cor, nível e agente
│   │       ├── ChessStatusCard.tsx  # Resumo do turno, fase da partida, último lance e placar
│   │       └── ChessInspectorCard.tsx# Inspetor de lances legais da peça selecionada e promoção
│   └── pages/
│       ├── TicTacToePage.tsx        # Página do Jogo da Velha (/)
│       ├── ChessPage.tsx            # Página do Jogo de Xadrez (/chess)
│       └── SlidesPage.tsx           # Apresentação de slides embutida (/slides)
│
└── docs/                            # Documentação Técnica e Guia de Agentes
    ├── documentacao-pt-br.md        # Documentação da base inicial
    ├── chess-agent.md               # Notas sobre o modo de agente no Xadrez
    ├── local-mcp-bridge.md          # Arquitetura e segurança da ponte local 127.0.0.1
    └── Modelfile                    # System Prompt completo (Ollama/Qwen) ensinando a IA a jogar
```
