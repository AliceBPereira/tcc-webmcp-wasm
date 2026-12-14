# MCPChess & Cardboard Games WebMCP

> **Trabalho de Conclusão de Curso (TCC)**  
> *MCPChess: Uma Avaliação Experimental sobre a Tomada de Decisão Sequencial de LLMs via WebMCP em Aplicações ReactJS*  
> **Autora:** Alice Barros Pereira · **Orientação:** Profª. Drª. Aline Marques Del Valle · **Instituição:** IFSULDEMINAS (2026)

Este repositório reúne o código-fonte completo, os motores em **Rust/WebAssembly**, a ponte segura **Local WebMCP Bridge**, a suíte de testes automatizados e a documentação técnica do TCC.

O projeto investiga como aplicações web modernas em **ReactJS** podem se tornar **AI-Ready** por meio do protocolo experimental **WebMCP** (*Web Model Context Protocol*), permitindo que agentes de Inteligência Artificial interajam diretamente com o estado e as ações da aplicação através de contratos **JSON Schema** tipados — eliminando *web scraping*, seletores CSS frágeis e visão computacional (*screen scraping*).

---

## Sumário

1. [Visão Geral e Fases do Projeto](#1-visão-geral-e-fases-do-projeto)
2. [Arquitetura em 4 Camadas](#2-arquitetura-em-4-camadas)
3. [Motores em Rust + WebAssembly](#3-motores-em-rust--webassembly)
4. [Camada WebMCP e Ponte Local Segura](#4-camada-webmcp-e-ponte-local-segura)
5. [Catálogo das 16 Tools Expostas](#5-catálogo-das-16-tools-expostas)
6. [Como Executar Localmente](#6-como-executar-localmente)
7. [Como Conectar Agentes de IA](#7-como-conectar-agentes-de-ia)
8. [Estrutura do Repositório](#8-estrutura-do-repositório)
9. [Guia para Continuidade do Estudo (Para Novos Pesquisadores)](#9-guia-para-continuidade-do-estudo-para-novos-pesquisadores)

---

## 1. Visão Geral e Fases do Projeto

O sistema foi desenvolvido de forma incremental em duas fases:

- **Fase 1 — Jogo da Velha (`/`):** Prova de Conceito (PoC) criada para validar a integração entre **React 19 + TypeScript**, um motor compilado em **Rust/WASM** (`engine/`, algoritmo Minimax invencível) e o registro imperativo de ferramentas via **WebMCP**.
- **Fase 2 — MCPChess (`/chess`):** Núcleo principal do TCC. Escala a arquitetura para o **Xadrez completo** seguindo as regras oficiais da FIDE (roque, *en passant*, promoção de peões, xeque-mate, afogamento, repetição, regra dos 50 lances e empate por material insuficiente após queda de seta), com **relógio Fischer** (9 ritmos de Bullet a Ilimitado) e um motor próprio em **Rust/WASM** (`engine-chess/`, Negamax com poda Alpha-Beta em 5 níveis de profundidade).

A aplicação também inclui uma rota `/slides` com a apresentação visual embutida do trabalho.

---

## 2. Arquitetura em 4 Camadas

Todo o projeto segue uma separação estrita de responsabilidades em quatro camadas desacopladas, mantendo uma **única fonte da verdade** no Controller React:

```mermaid
flowchart TB
    subgraph Browser["Navegador Web (Aplicação Cliente)"]
        UI["1. Camada Visual (React 19 + Tailwind CSS v4)<br/>TicTacToePage.tsx | ChessPage.tsx"]
        CTRL["2. Camada de Controle (Custom Hooks)<br/>useTicTacToeController.ts | useChessController.ts"]
        RULES["Regras & Estado FIDE em TS<br/>ticTacToe.ts | chessGame.ts (chess.js)"]
        WASM_BRIDGE["Ponte TS ↔ WASM<br/>wasmEngine.ts | chessEngine.ts"]
        WASM_RUST["3. Motores em Rust (WebAssembly)<br/>engine/ (Minimax) | engine-chess/ (Negamax + Alpha-Beta)"]
        WEBMCP["4. Camada WebMCP (Exposição de Tools)<br/>useWebMcpTools.ts | useChessWebMcpTools.ts"]
    end

    subgraph Agents["Ecossistema de Agentes de IA"]
        CHROME_MCP["Canal 1: Chrome WebMCP Nativo<br/>navigator.modelContext (Chrome 146+)"]
        LOCAL_WS["Canal 2: Local WebMCP Bridge (ws://127.0.0.1:4318)<br/>localWebMcpBridge.ts ↔ webmcp-bridge.mjs"]
        AGY["Agentes Externos via MCP (stdio)<br/>Antigravity / LLMs (Ollama / Qwen)"]
    end

    UI <-->|"Eventos & Snapshot"| CTRL
    CTRL <-->|"Validação de Regras"| RULES
    CTRL <-->|"Cálculo de IA / Dicas"| WASM_BRIDGE
    WASM_BRIDGE <-->|"FFI Binária (wasm-bindgen)"| WASM_RUST
    WEBMCP <-->|"flushSync + getSnapshot()"| CTRL
    WEBMCP -->|"registerTool()"| CHROME_MCP
    WEBMCP -->|"registerLocalBridgeTool()"| LOCAL_WS
    LOCAL_WS <-->|"JSON-RPC 2.0"| AGY
```

### Decisões de Engenharia Críticas

1. **Global Registry (`__ticTacToeWebMcpRegistry` / `__chessWebMcpRegistry`):** A API experimental do Chrome lança `InvalidStateError: Duplicate tool name` se uma tool for registrada novamente a cada re-renderização ou no duplo *mount* do `React.StrictMode`. Para resolver isso, as tools são registradas **uma única vez** por sessão, e o objeto global aponta sempre para o `controller` mais recente, que expõe `getSnapshot()` atualizado.
2. **Sincronização Imediata com `flushSync`:** Ao receber uma jogada de um agente (`play_move`, `play_chess_move` ou `switch_active_game`), o controller envolve a atualização de estado em `flushSync(...)` (`react-dom`). Isso garante que o DOM seja atualizado imediatamente **antes** da tool retornar o JSON ao agente, evitando dessincronização entre tela e resposta.
3. **Erros Estruturados (`ok: false`) e Autocorreção:** Jogadas ilegais não lançam exceções não tratadas; elas retornam `{ ok: false, code, message, gameState }`. Isso permite que o LLM leia o motivo do erro e se corrija autonomamente na chamada seguinte (*Self-Correction Loop*).
4. **Separação `chess.js` vs. `cozy-chess`:** No frontend, `chess.js` gerencia o ciclo oficial da partida (SAN, FEN, histórico, casas legais na UI, empate por material insuficiente). No motor Rust, `cozy-chess` fornece apenas *bitboards* de 64 bits de alta velocidade para a árvore de busca.

---

## 3. Motores em Rust + WebAssembly

Os binários `.wasm` são compilados automaticamente pelo script [`scripts/build-wasm.mjs`](scripts/build-wasm.mjs) usando `wasm-pack` nos hooks `predev`, `prebuild` e `pretest` do `package.json`, e importados diretamente pelo Vite via `vite-plugin-wasm`.

### Fase 1: `engine/` (Jogo da Velha)
- **Ponte binária:** `boardToEngineCells` ([`src/lib/ticTacToe.ts`](src/lib/ticTacToe.ts)) converte o tabuleiro para um `Uint8Array` de 9 bytes (`0` = vazio, `1` = `X`, `2` = `O`).
- **Algoritmo ([`engine/src/ai.rs`](engine/src/ai.rs)):** Minimax completo com pontuação ajustada pela profundidade (`10 - depth` para vitória; `depth - 10` para derrota) e heurística de ordenação `MOVE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7]` (centro, cantos, bordas).

### Fase 2: `engine-chess/` (Xadrez)
- **Interface ([`engine-chess/src/lib.rs`](engine-chess/src/lib.rs)):** Recebe uma string **FEN** e o nível (`1..5`), retornando o melhor lance em notação **UCI** (ex.: `e2e4`, `e1g1`, `a7a8q`).
- **Níveis ([`engine-chess/src/levels.rs`](engine-chess/src/levels.rs)):** Mapeia os níveis `1` a `5` (Beginner a Expert) diretamente para profundidades de `1` a `5` *plies* (meios-lances).
- **Busca ([`engine-chess/src/search.rs`](engine-chess/src/search.rs)):** **Negamax com poda Alpha-Beta**, tratamento de distância até o xeque-mate (`-100_000 + ply`) e **ordenação de lances** (*Move Ordering*) com:
  1. Capturas inspiradas em **MVV-LVA** (*Most Valuable Victim, Least Valuable Attacker*), incluindo *en passant*;
  2. Promoções de peão;
  3. Lances que dão xeque;
  4. Roque;
  5. Controle do centro (`d4, e4, d5, e5`).
- **Avaliação Estática ([`engine-chess/src/evaluation.rs`](engine-chess/src/evaluation.rs)):** Balanço material em *centipawns* (`P=100, N=320, B=330, R=500, Q=900`), *Piece-Square Tables* (PST) espelhadas por cor, bônus de segurança do Rei em casas de roque, bônus por xeque e bônus de mobilidade (`+2` por lance legal).

---

## 4. Camada WebMCP e Ponte Local Segura

Como o suporte nativo a `navigator.modelContext` ainda é experimental (restrito ao Chrome Beta 146+ com *flags*) e clientes MCP desktop/CLI (como o Antigravity via `stdio`) não acessam diretamente a aba do navegador, o projeto adota uma **arquitetura dupla**:

1. **Canal 1 — Chrome WebMCP Nativo:** Registra as tools diretamente em `navigator.modelContext` / `document.modelContext` quando disponível no navegador.
2. **Canal 2 — Localhost WebMCP Bridge (`scripts/webmcp-bridge.mjs` + `src/lib/localWebMcpBridge.ts`):** Um daemon Node.js que fala **MCP JSON-RPC 2.0 via `stdio`** com o agente externo e mantém um **WebSocket exclusivamente local (`ws://127.0.0.1:4318/ws`)** com a aba aberta no navegador (tanto em `localhost` quanto em deploy estático na Vercel).

### Garantias de Segurança da Ponte Local
1. **Opt-in explícito:** A página nunca abre conexão WebSocket sozinha ao carregar; o usuário precisa clicar em **Local MCP** no topo da interface e iniciar o pareamento.
2. **Trava em Loopback (`127.0.0.1`):** Cliente e servidor restringem o bind e o destino a `127.0.0.1`, validando `socket.remoteAddress` e o header `Host` (bloqueio contra acesso via Wi-Fi/LAN e *DNS Rebinding*).
3. **Allowlist estrita de `Origin` (anti-CSWSH):** Aceita apenas origens locais (`5173`, `4173`) ou domínios `https://` autorizados explicitamente via `--allow-origin`.
4. **Token criptográfico de 192 bits:** Validado com `crypto.timingSafeEqual` no primeiro frame pós-abertura do WebSocket (nunca na URL), com timeout de 4 s e *rate-limit*.
5. **Bloqueio de CSRF em endpoints HTTP internos:** Rejeita requisições com headers de navegador (`Origin` ou `Sec-Fetch-Site`) e exige segredo IPC local (`0600`).
6. **Allowlist estrita das 16 tools:** Zero uso de `eval` e validação dos parâmetros.

Mais detalhes em [`docs/local-mcp-bridge.md`](docs/local-mcp-bridge.md).

---

## 5. Catálogo das 16 Tools Expostas

| Escopo | Tool | Descrição |
| :--- | :--- | :--- |
| **Ponte / Navegação** | `get_bridge_status` | Informa se há aba pareada, rota atual (`/`, `/chess`, `/slides`) e tools ativas. |
| **Ponte / Navegação** | `get_active_game` | Retorna qual jogo está montado (`tic-tac-toe` ou `chess`) e suas tools. |
| **Ponte / Navegação** | `switch_active_game` | Navega a aba entre `/` e `/chess` via React Router sincronizado com `flushSync`. |
| **Jogo da Velha** | `get_game_state` | Retorna tabuleiro, modo, turno, `agentCanPlay`, vencedor, empate, `legalMoves` e placar. |
| **Jogo da Velha** | `configure_match` | Configura `mode` (`pvp` \| `vs-computer`) e `humanPlayer` (`X` \| `O`). |
| **Jogo da Velha** | `play_move` | Joga em uma casa semântica (`top-left`, `center`, ..., `bottom-right`). |
| **Jogo da Velha** | `get_move_hint` | Consulta o motor Minimax em Rust/WASM e retorna sugestão + explicação tática. |
| **Jogo da Velha** | `clear_board` | Limpa o tabuleiro mantendo o placar acumulado. |
| **Jogo da Velha** | `reset_score` | Limpa o tabuleiro e zera o placar. |
| **Xadrez** | `get_chess_state` | Retorna `fen`, `turnColor`, `agentCanPlay`, `phase`, `clock` (ms e formatado), `lastMove`, `pendingPromotion`, 64 casas e `scores`. |
| **Xadrez** | `configure_chess_match` | Configura `mode`, `humanColor`, `engineLevel` (`1..5`), `agentColor` e `timeControl` (`1+0`..`unlimited`). |
| **Xadrez** | `get_legal_moves` | Lista lances legais a partir de `fromSquare` (`a1`..`h8`) com `san`, `uci`, captura, promoção, roque e *en passant*. |
| **Xadrez** | `play_chess_move` | Executa lance `{ fromSquare, toSquare, promotion? }` e atualiza relógio/estado. |
| **Xadrez** | `get_chess_hint` | Consulta o motor Negamax em Rust/WASM no nível atual e explica o motivo tático. |
| **Xadrez** | `clear_chess_board` | Reinicia tabuleiro e relógios mantendo o placar. |
| **Xadrez** | `reset_chess_score` | Reinicia tabuleiro, relógios e zera o placar. |

---

## 6. Como Executar Localmente

### Pré-requisitos

- **Node.js** (v20+ recomendado) e **npm**
- **Rust & Cargo** (`rustup`) com o target WebAssembly instalado:
  ```bash
  rustup target add wasm32-unknown-unknown
  ```
- **`wasm-pack`** (instalado globalmente ou via `npx` / dependência do projeto):
  ```bash
  cargo install wasm-pack
  ```

### Instalação e Execução

```bash
# 1. Instalar dependências JS/TS
npm install

# 2. Compilar os motores Rust/WASM e subir o servidor Vite (http://localhost:5173)
npm run dev
```

### Build de Produção e Testes

```bash
# Build completo (compila WASM + checa TypeScript + gera dist/)
npm run build

# Testes TypeScript (regras, relógio FIDE, bridge MCP) com Vitest
npm test

# Testes unitários dos motores Rust (Minimax e Negamax/Alpha-Beta)
npm run test:engine
```

---

## 7. Como Conectar Agentes de IA

### Opção A — Ponte Local MCP (Antigravity ou Clientes MCP `stdio`)

1. Suba a aplicação (`npm run dev`).
2. Em outro terminal, inicie ou inspecione o daemon da ponte para obter o **Pairing Token**:
   ```bash
   npm run mcp:bridge
   ```
   *(O plugin local do Antigravity já está configurado em [`.agents/plugins/cardboard-games-webmcp/mcp_config.json`](.agents/plugins/cardboard-games-webmcp/mcp_config.json). Se o daemon já estiver ativo, `npm run mcp:bridge` apenas exibe o token atual.)*
3. No navegador, clique em **Local MCP** na barra superior, cole o token e clique em **Connect 127.0.0.1**.
4. Para conectar com a aplicação publicada na Vercel (`https://...vercel.app`), autorize a origem explicitamente:
   ```bash
   npm run mcp:bridge -- --allow-origin https://seu-deploy.vercel.app
   ```

### Opção B — Chrome WebMCP Nativo + Ollama Local

1. Use o **Google Chrome 146+** com a flag `chrome://flags/#enable-webmcp-testing` ativada e a extensão **Model Context Tool Inspector**.
2. Para rodar modelos locais via Ollama (ex.: `qwen3.5:2b`), utilize o `Modelfile` pronto em [`docs/Modelfile`](docs/Modelfile), que contém o *system prompt* completo com as regras de uso das tools.

---

## 8. Estrutura do Repositório

```text
.
├── engine/                          # Motor Rust/WASM do Jogo da Velha (Minimax)
├── engine-chess/                    # Motor Rust/WASM do Xadrez (Negamax + Alpha-Beta + PST)
├── scripts/
│   ├── build-wasm.mjs               # Compilação automática dos dois crates via wasm-pack
│   ├── test-rust.mjs                # Runner dos testes Cargo
│   ├── webmcp-bridge.mjs            # Daemon MCP (stdio + HTTP IPC + WebSocket 127.0.0.1)
│   └── webmcp-bridge.test.mjs       # Testes de segurança e protocolo da ponte
├── src/
│   ├── lib/                         # Regras (ticTacToe.ts, chessGame.ts), pontes WASM e localWebMcpBridge.ts
│   ├── hooks/                       # Controllers React e registro das tools WebMCP
│   ├── components/                  # UI Cardboard/Paper Edition (inclui pasta chess/ e LocalMcpPopup)
│   ├── pages/                       # TicTacToePage (/), ChessPage (/chess) e SlidesPage (/slides)
│   └── types/webmcp.d.ts            # Tipagem TypeScript da API experimental navigator.modelContext
├── docs/
│   ├── mapeamento-completo-tcc.md   # Documentação técnica detalhada de todo o sistema
│   ├── local-mcp-bridge.md          # Arquitetura e camadas de segurança da ponte local
│   ├── chess-agent.md               # Notas sobre o modo agentColor no Xadrez
│   ├── perguntas-banca-tcc.md       # Guia de arguição, métricas consolidadas e respostas técnicas
│   └── Modelfile                    # System prompt completo para agentes locais (Ollama/Qwen)
├── apresentacao/animacoes/          # GIFs usados na defesa e documentação visual
└── .agents/plugins/cardboard-games-webmcp/ # Configuração do plugin MCP para o Antigravity
```

---

## 9. Guia para Continuidade do Estudo (Para Novos Pesquisadores)

Se você deseja continuar a pesquisa ou evoluir este TCC, abaixo está o resumo do que já foi validado experimentalmente, as limitações conhecidas e os caminhos mais promissores para extensão.

### Síntese dos Resultados Já Obtidos (Baseline Experimental)
Na Fase 2 (`MCPChess`), foram executadas **44 partidas** totalizando **12h 31m** de jogo ativo (com uso rigorosamente **0** de `get_chess_hint`, auditado por logs):
- **Série Diagnóstica (5 partidas):** 187 lances, **98,9%** de legalidade direta (apenas 2 rejeições espaciais, com **100% de autocorreção** imediata após retorno `ok: false`).
- **Bateria `vs-computer` (25 partidas, L1–L5):** **78,0%** de aproveitamento geral (100% em L1 e L2; queda para 60% em L4 e L5 quando o motor Rust passa a calcular 4 a 5 *plies* à frente).
- **Bateria `PvP` (14 partidas — 8 jogadores humanos + 1 auto-jogo):** **78,6%** de aproveitamento (11 vitórias e 3 derrotas, incluindo adjudicação técnica de 5 partidas interrompidas).
- **Latência vs. Ciclo Completo:** A chamada da tool WebMCP levou entre **6,2 s e 11,1 s** (média ~7,3 s no PvP), enquanto o ciclo completo entre lances ficou entre **24 s e 42 s**. O overhead do WebSocket local e do Rust/WASM é desprezível frente à inferência do LLM.
- **Repetibilidade e Determinismo:** O motor Rust/WASM é determinístico (entropia zero), e o LLM apresentou baixa variabilidade de abertura (medida via *Longest Common Prefix* e *Índice de Jaccard*).

### Limitações Conhecidas
1. **Suporte experimental do WebMCP:** A API `navigator.modelContext` ainda exige Chrome Beta/Canary com *flags*, tornando a Ponte Local (`webmcp-bridge.mjs`) essencial para agentes externos.
2. **Pressão temporal:** Devido à latência de inferência em nuvem (segundos por lance), cadências rápidas sem incremento (ex.: `1+0`, `3+0` ou mesmo `10+0` em partidas longas) podem levar à derrota por tempo mesmo com grande vantagem material.
3. **Alucinação espacial pontual:** Sem visão de bitboard, LLMs ocasionalmente tentam mover peças através de peças aliadas — mitigado pela validação rígida no controller e retorno estruturado `ok: false`.

### Roteiro Sugerido para Trabalhos Futuros

1. **Evolução do Motor Rust/WASM (`engine-chess/`):**
   - Implementar *Iterative Deepening* com controle de tempo em [`engine-chess/src/search.rs`](engine-chess/src/search.rs).
   - Adicionar **Tabelas de Transposição** com *hashing* de Zobrist para evitar reavaliar posições repetidas.
   - Adicionar **Quiescence Search** (extensão de busca em capturas/xeques) para eliminar o efeito horizonte em trocas táticas.
   - Integrar um livro de aberturas (*Polyglot* ou variações aleatórias controladas) para quebrar o determinismo absoluto nas primeiras jogadas.
2. **Confrontos Multiagente (`LLM vs. LLM`):**
   - Estender [`scripts/webmcp-bridge.mjs`](scripts/webmcp-bridge.mjs) e [`src/hooks/useChessController.ts`](src/hooks/useChessController.ts) para parear dois clientes MCP distintos (ex.: um modelo em nuvem de Brancas contra um modelo local via Ollama de Pretas) jogando autonomamente no mesmo tabuleiro.
3. **Engenharia de Contexto e Comparação de Modelos:**
   - Avaliar o impacto de *reasoning models*, variação de temperatura e envio proativo dos lances legais (`get_legal_moves`) na taxa de legalidade e na diversidade de aberturas (LCP / Jaccard).
4. **Generalização para Aplicações Corporativas:**
   - Aplicar o mesmo padrão de 4 camadas (**React + Controller Determinístico + Contratos JSON Schema WebMCP + Ponte Local**) em sistemas reais fora do domínio de jogos (ex.: planilhas interativas, ERPs, sistemas acadêmicos ou fluxos financeiros multi-etapa).
