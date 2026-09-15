# Documentação Técnica em PT-BR

Este documento explica três partes principais do projeto:

1. A aplicação web de jogo da velha.
2. O uso de WebAssembly com Rust.
3. A integração com WebMCP no Chrome.

O objetivo é deixar claro como cada parte funciona e como foi implementada no código atual.

## 1. Visão Geral do Projeto

Este projeto é um jogo da velha com as seguintes características:

- Interface feita com `React + Vite + Tailwind CSS`.
- Lógica visual e de fluxo da partida no frontend em `TypeScript`.
- Motor de avaliação e IA em `Rust`, compilado para `WebAssembly`.
- Integração experimental com `WebMCP` para que agentes no Chrome possam interagir com o jogo de forma estruturada.

Hoje a aplicação suporta:

- `PVP` local.
- `Vs Computer`.
- Escolha do marcador humano: `X` ou `O`.
- Traço visual na linha vencedora.
- Exposição de ferramentas para agentes via WebMCP.

Arquivos centrais:

- `src/App.tsx`
- `src/hooks/useTicTacToeController.ts`
- `src/hooks/useWebMcpTools.ts`
- `src/lib/wasmEngine.ts`
- `engine/src/lib.rs`
- `engine/src/board.rs`
- `engine/src/ai.rs`

---

## 2. A Aplicação

### 2.1. O que a aplicação faz

A aplicação renderiza o tabuleiro, os controles da partida e o status do jogo. Ela também coordena:

- estado atual do tabuleiro
- jogador da vez
- placar
- modo de jogo
- jogador humano
- turno do computador
- resultado da rodada

O componente raiz é `src/App.tsx`.

Ele é propositalmente simples: a tela consome um controller e apenas conecta os componentes visuais às ações.

### 2.2. Estrutura da interface

Os principais componentes são:

- `src/components/GameBoard.tsx`
  - renderiza o tabuleiro e o traço de vitória
- `src/components/GameCell.tsx`
  - renderiza cada casa do tabuleiro
- `src/components/MatchSettingsCard.tsx`
  - renderiza a configuração de modo e marcador
- `src/components/StatusCard.tsx`
  - mostra turno, vencedor, modo e placar
- `src/components/PaperButton.tsx`
  - botão reutilizável no estilo visual do projeto

O visual é inspirado em `example.html` e foi traduzido para a base React/Tailwind em `src/index.css`.

### 2.3. Como o estado da partida funciona

A lógica principal foi concentrada em `src/hooks/useTicTacToeController.ts`.

Esse hook funciona como a camada central da aplicação. Ele expõe:

- `snapshot`
  - um retrato completo e derivado do estado atual da partida
- `actions`
  - operações que alteram o jogo de forma controlada

Principais ações:

- `clearBoard()`
- `resetScore()`
- `configureMatch(mode, humanPlayer)`
- `playMoveAtIndex(index)`
- `playMoveAtCell(cell)`
- `getMoveHint()`

### 2.4. Por que usar um controller

Antes da extração, a lógica estava concentrada diretamente em `App.tsx`.

Ao mover a lógica para `useTicTacToeController`, o projeto ganhou:

- separação clara entre UI e regras de negócio
- reuso da mesma lógica para clique humano, IA e WebMCP
- menor risco de divergência entre o estado visual e o estado interno
- base melhor para evoluir para outros jogos, como xadrez

### 2.5. Fluxo de uma jogada

Fluxo simplificado:

1. O usuário clica em uma casa ou uma tool do WebMCP pede uma jogada.
2. O controller valida se a jogada é permitida.
3. O tabuleiro é atualizado.
4. O resultado da rodada é recalculado.
5. Se houver vitória, o placar é atualizado.
6. Se a rodada continuar, o turno troca.
7. Se for a vez do computador, o hook agenda a jogada automática.

Ponto importante:

- o controller usa `flushSync` quando uma ação vem de tool do WebMCP, para garantir que a UI reflita a mudança antes da resposta da tool ser devolvida.

Isso aparece em `src/hooks/useTicTacToeController.ts`.

### 2.6. Modo contra computador

No modo `vs-computer`:

- o humano escolhe `X` ou `O`
- o computador automaticamente fica com o marcador oposto
- quando o turno passa para o computador, o hook chama o motor em WebAssembly para escolher a melhor jogada

Isso acontece em `useTicTacToeController.ts` no `useEffect` que observa:

- `snapshot.boardKey`
- `snapshot.computerPlayer`
- `snapshot.isComputerTurn`

### 2.7. Dicas de jogada

O controller também implementa `getMoveHint()`.

A estratégia atual é:

- pedir a melhor jogada ao engine Rust/WASM
- traduzir essa melhor jogada em uma dica mais amigável no frontend

Exemplos de razão da dica:

- `winning-move`
- `block-opponent`
- `take-center`
- `take-corner`
- `best-available`

Isso deixa a engine simples e mantém a explicação da UI no TypeScript.

---

## 3. WebAssembly

### 3.1. O que é WebAssembly

WebAssembly, ou `WASM`, é um formato binário executado pelo navegador.

Na prática, ele permite rodar código compilado de linguagens como Rust com boa performance dentro da aplicação web.

Neste projeto, o WebAssembly foi usado para validar a viabilidade de uma arquitetura que depois pode ser reaproveitada em um jogo mais complexo, como xadrez.

### 3.2. Por que usar WebAssembly aqui

Para jogo da velha, o ganho bruto de performance não é obrigatório. O principal objetivo aqui foi:

- validar a integração `React + TypeScript + Rust + WASM`
- separar a UI do motor do jogo
- criar uma base técnica reutilizável para algoritmos mais pesados no futuro

### 3.3. Estrutura do engine Rust

O engine fica na pasta `engine/`.

Arquivos principais:

- `engine/Cargo.toml`
- `engine/src/board.rs`
- `engine/src/ai.rs`
- `engine/src/lib.rs`

#### `engine/src/board.rs`

Responsabilidades:

- definir o tamanho do tabuleiro
- definir as linhas vencedoras
- representar os jogadores em Rust
- validar e converter a entrada vinda do JavaScript
- identificar vitória e empate

Representação atual:

- `0` = vazio
- `1` = X
- `2` = O

Essa decisão simplifica a interoperabilidade entre TypeScript e Rust.

#### `engine/src/ai.rs`

Responsabilidade:

- escolher a melhor jogada para a IA

A implementação usa `minimax` clássico.

Regras da avaliação:

- vitória da IA = pontuação positiva
- derrota = pontuação negativa
- empate = zero
- vitória mais rápida vale mais do que vitória tardia

Também existe uma ordem preferencial de casas:

- centro
- cantos
- bordas

Isso ajuda a IA a manter escolhas naturais quando mais de uma jogada tem valor equivalente.

#### `engine/src/lib.rs`

Responsabilidade:

- expor funções Rust para JavaScript via `wasm-bindgen`

Funções exportadas:

- `get_winner(cells)`
- `get_winning_line_index(cells)`
- `is_draw_board(cells)`
- `best_move(cells, ai_player)`

### 3.4. Ponte TypeScript <-> WASM

O frontend conversa com o pacote gerado pelo Rust em `src/lib/wasmEngine.ts`.

Esse arquivo faz duas coisas principais:

- converte o estado do frontend em um formato aceito pelo engine
- expõe funções simples para o resto da aplicação

Funções principais:

- `getGameResultFromWasm(board)`
- `getBestMoveFromWasm(board, player)`

### 3.5. Como o build do WASM funciona

O `package.json` possui scripts específicos:

```json
{
  "wasm:build": "wasm-pack build \"engine\" --target bundler --out-dir pkg --out-name tic_tac_toe_engine",
  "predev": "npm run wasm:build",
  "prebuild": "npm run wasm:build",
  "pretest": "npm run wasm:build"
}
```

Isso significa:

- antes do `dev`, o pacote WebAssembly é gerado
- antes do `build`, o pacote também é gerado
- antes dos testes, o pacote também é regenerado

O Vite usa `vite-plugin-wasm` para suportar esse consumo no bundling.

### 3.6. Benefícios da abordagem adotada

- frontend continua simples e legível
- motor pode evoluir separadamente
- regras e IA não ficam espalhadas pela UI
- base pronta para migrar depois para algo mais pesado, como xadrez

---

## 4. WebMCP

### 4.1. O que é WebMCP

WebMCP é uma proposta experimental para que páginas web exponham ferramentas estruturadas para agentes dentro do navegador.

Em vez do agente “adivinhar” a interface visual, a página publica funções com:

- nome
- descrição
- schema de entrada
- execução controlada

Neste projeto, a base conceitual veio da documentação em `docs/webmcp-docs.txt.txt`.

### 4.2. Por que usar WebMCP neste projeto

O objetivo foi permitir que um agente:

- leia o estado do jogo
- configure a partida
- faça jogadas por um humano
- limpe o tabuleiro
- zere o placar

Isso é útil para:

- testar a integração com agentes
- permitir automação assistida no navegador
- validar a arquitetura para futuras features mais avançadas

### 4.3. Por que a API imperativa foi escolhida

O projeto usa a API imperativa do WebMCP, e não a declarativa baseada em formulários.

Motivos:

- a UI atual é baseada em `React` e estado controlado
- o jogo não é naturalmente modelado como `<form>`
- as ações já existiam como funções do controller
- o estado da partida muda dinamicamente e precisava ser validado em tempo real

### 4.4. Onde a integração foi implementada

A integração fica em:

- `src/hooks/useWebMcpTools.ts`
- `src/types/webmcp.d.ts`

#### `src/types/webmcp.d.ts`

Esse arquivo declara os tipos mínimos da API experimental do Chrome:

- `ModelContextTool`
- `ModelContext`
- `registerTool(...)`
- `Navigator.modelContext`

Isso evita depender de tipos externos ainda inexistentes no TypeScript padrão.

#### `src/hooks/useWebMcpTools.ts`

Esse hook faz:

- detectar suporte ao WebMCP
- manter referência ao controller atual
- registrar tools uma única vez
- devolver respostas estruturadas para o agente
- impedir que erros normais derrubem o React

### 4.5. Tools atualmente expostas

Hoje o hook registra as seguintes tools:

- `get_game_state`
- `configure_match`
- `clear_board`
- `reset_score`
- `play_move`

Observação importante:

- a função de dica existe no controller como `getMoveHint()`
- a tool `get_move_hint` está preparada conceitualmente, mas o registro dela está comentado no arquivo `src/hooks/useWebMcpTools.ts` neste momento
- isso foi mantido assim durante a estabilização da integração com o preview do Chrome

### 4.6. Formato das respostas

As tools não devem lançar exceções normais de fluxo. Em vez disso, retornam uma estrutura parecida com:

```json
{
  "ok": false,
  "code": "computer-turn",
  "message": "Wait for the computer to finish its move before playing.",
  "gameState": {
    "currentPlayer": "O",
    "legalMoves": ["top-left", "center"]
  }
}
```

Quando a operação dá certo, o retorno contém:

- `ok: true`
- `message`
- `gameState`
- e, se aplicável, dados extras como `playedCell`

### 4.7. Como o estado é usado no WebMCP

O hook não re-registra tools a cada jogada.

Em vez disso:

- as tools são registradas uma vez
- o `controller` atual é guardado em um registry global simples
- cada execução da tool lê o estado mais recente com `getSnapshot()`

Essa abordagem foi adotada para evitar problemas com:

- `Duplicate tool name`
- re-registro excessivo em `StrictMode`
- crash do app durante mudanças rápidas de estado

### 4.8. Problema real corrigido durante a integração

Durante os testes, houve um problema em que o tabuleiro sumia ao acionar certas tools.

Causa:

- o hook estava tentando registrar tools repetidamente em mudanças de estado
- o preview do Chrome lançava `InvalidStateError: Duplicate tool name`
- a exceção subia para o React e derrubava o componente principal

Correção aplicada:

- registro estável das tools
- retorno estruturado para erros normais
- proteção com `try/catch` ao registrar tools

### 4.9. Limitações do WebMCP neste projeto

Como a documentação já indica, essa API ainda é um preview.

Limitações relevantes:

- funciona apenas no Chrome compatível com a flag experimental
- exige um contexto de navegação visível
- a API ainda pode mudar
- o comportamento pode variar entre builds experimentais do navegador

### 4.10. Como testar WebMCP localmente

Pré-requisitos gerais, de acordo com a documentação local:

1. usar Chrome `146+`
2. ativar a flag `chrome://flags/#enable-webmcp-testing`
3. reiniciar o navegador
4. instalar a extensão `Model Context Tool Inspector`
5. abrir o projeto localmente com `npm run dev`

Depois disso, a extensão deve conseguir enxergar as tools registradas pela página.

---

## 5. Fluxo Completo Entre Aplicação, WebAssembly e WebMCP

### 5.1. Jogada humana pela interface

1. O usuário clica em uma casa.
2. `App.tsx` chama `actions.playMoveAtIndex(...)`.
3. O controller valida a jogada.
4. O resultado é calculado com o engine WASM.
5. O estado é atualizado.
6. A UI re-renderiza.

### 5.2. Jogada automática do computador

1. O controller detecta que é turno do computador.
2. O hook chama `getBestMoveFromWasm(...)`.
3. O engine Rust calcula a melhor jogada.
4. O controller aplica a jogada.
5. A UI re-renderiza.

### 5.3. Jogada vinda de um agente via WebMCP

1. O agente chama a tool `play_move`.
2. `useWebMcpTools.ts` recebe os parâmetros.
3. A tool chama `controller.actions.playMoveAtCell(...)`.
4. O controller valida e atualiza o estado.
5. A resposta da tool devolve o novo `gameState`.

---

## 6. Arquitetura Resumida

```text
React UI
  -> App.tsx
  -> componentes visuais

Controller de Partida
  -> useTicTacToeController.ts
  -> regras de fluxo, estado e ações

Ponte TypeScript/WASM
  -> wasmEngine.ts

Engine Rust
  -> board.rs
  -> ai.rs
  -> lib.rs

Integração com Agentes
  -> useWebMcpTools.ts
  -> webmcp.d.ts
```

---

## 7. Scripts Principais

### Desenvolvimento

```bash
npm run dev
```

### Build de produção

```bash
npm run build
```

### Testes do frontend

```bash
npm test
```

### Testes do engine Rust

```bash
npm run test:engine
```

---

## 8. Conclusão

Este projeto foi estruturado para servir como uma base limpa e evolutiva.

Em resumo:

- a aplicação React cuida da interface e da experiência visual
- o controller centraliza a lógica da partida
- o WebAssembly com Rust cuida da validação do jogo e da IA
- o WebMCP expõe ações estruturadas para agentes no navegador

Essa separação melhora:

- organização do código
- manutenção futura
- legibilidade
- possibilidade de evolução para jogos mais complexos

Se o próximo passo for xadrez, a decisão mais importante deste projeto já foi validada: separar claramente UI, controller e engine.
