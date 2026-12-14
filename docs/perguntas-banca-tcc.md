# Guia de Arguição — Banca do TCC (MCPChess)

**Trabalho:** *MCPChess: Uma Avaliação Experimental sobre a Tomada de Decisão Sequencial de LLMs via WebMCP em Aplicações ReactJS*  
**Autora:** Alice Barros Pereira · **Orientação:** Profª. Drª. Aline Marques Del Valle · **IFSULDEMINAS (2026)**

---

## 1. Estratégia de Resposta na Banca e Alertas Pré-Defesa

### Fórmula simples em 3 passos para responder com segurança
Quando qualquer membro da banca fizer uma pergunta, evite respostas longas e confusas. Use sempre esta sequência:

1. **Resposta direta em 1 frase:** responda "sim", "não" ou o porquê principal logo no começo.
2. **Explicação simples (sem jargão solto):** explique *como* funciona na prática, pensando também em quem não domina aquele detalhe técnico.
3. **Evidência do seu TCC:** feche ligando a resposta a algo que você implementou ou mediu no projeto (ex.: *"como vimos nas 44 partidas..."*, *"como aconteceu no lance 23..."*).

> **Regra de ouro:** se não souber um detalhe que não foi testado no trabalho, não invente. Diga com tranquilidade: *"Não avaliamos essa variável específica neste escopo, mas no protocolo experimental observamos..."* ou *"Esse é justamente um dos pontos mapeados para trabalhos futuros."*

---

### Alerta pré-banca: pontos de atenção da revisão da monografia
Antes de subir para apresentar, confira estes pontos sinalizados nos comentários da sua orientadora na versão revisada do documento:

- **Conferência numérica entre Tabela 1, Figura 13 e Figura 15:** confirme antes da apresentação a diferença entre **latência da chamada da ferramenta WebMCP** (`8,4 s` em L1; `6,2–6,4 s` em L2–L4; `11,1 s` em L5) e **tempo médio do ciclo completo por lance** (`35,80 s` em L1; `25,19 s` em L2; `25,27 s` em L3; `24,11 s` em L4; `42,60 s` em L5 — mostrado dentro das barras do Painel A da Figura 15), além de checar se os números das legendas e dos gráficos exportados estão alinhados nos slides.
- **Quem tem "nível" é o motor, não a IA:** deixe sempre claro na fala que o Gemini (LLM) manteve o mesmo comportamento em todas as partidas; quem varia de L1 a L5 é a profundidade de busca do motor adversário em Rust/WASM.
- **Ordem cronológica dos experimentos:** se a banca perguntar pela ordem de execução, lembre que a **Série Diagnóstica (5 partidas)** veio antes da bateria principal de 25 partidas `vs-computer` e das 14 partidas `PvP`.

---

## 2. Bloco 1 — Conceitos Base (MCP, WebMCP, LLMs e Transformers)

### Q1. Qual a diferença entre MCP e WebMCP e por que não usar apenas raspagem de DOM ou visão computacional?
- **Resposta direta:** O **MCP** padroniza como agentes de IA se conectam a ferramentas no servidor ou na máquina local; o **WebMCP** leva essa mesma ideia para dentro do navegador, permitindo que a própria página web exponha comandos estruturados sem depender da interface visual.
- **Explicação clara:**
  - **Raspagem de DOM:** o robô lê o código HTML da página. É frágil porque qualquer troca de classe CSS, botão ou layout quebra a automação.
  - **Visão computacional (*screen scraping*):** o modelo tira capturas de tela e tenta "adivinhar" coordenadas de clique. Isso aumenta a latência, consome muitos tokens e ainda pode errar o alvo.
  - **WebMCP:** inverte a lógica — em vez de a IA tentar adivinhar a tela, o front-end entrega um contrato JSON claro e tipado dizendo exatamente quais ações existem e quais parâmetros aceitam.
- **Evidência do TCC:** Na Fase 1 (Jogo da Velha) e na Fase 2 (MCPChess), o agente jogou diretamente pelo contrato estruturado sem ler pixels nem HTML, mantendo entre **98,9% e 100%** de legalidade direta nos lances.

---

### Q2. O WebMCP já é um padrão pronto e suportado nos navegadores comerciais?
- **Resposta direta:** **Não**, ele ainda é uma especificação experimental em incubação (W3C Web Machine Learning Community Group), restrita hoje a versões de teste como o **Google Chrome Beta 146+** com *flags* experimentais habilitadas.
- **Explicação clara:** Como navegadores comuns ainda não habilitam `navigator.modelContext` por padrão e clientes MCP externos (como agentes desktop/CLI via `stdio`) não acessam diretamente a aba do navegador, isso cria um desafio real de compatibilidade.
- **Evidência do TCC:** Foi exatamente por essa limitação do ecossistema atual que implementamos uma **arquitetura dupla**: a página registra as ferramentas na API nativa `navigator.modelContext` quando disponível **e** também em uma **Ponte Local** (`127.0.0.1:4318`) para funcionar em qualquer ambiente com o Antigravity.

---

### Q3. O que são arquiteturas baseadas em Transformers / inferência probabilística e por que a IA erra lances óbvios (como `Qc7#` no lance 23)?
- **Resposta direta:** Transformers são a arquitetura de rede neural por trás dos LLMs modernos; eles decidem por **inferência probabilística** sobre sequências de texto (tokens), sem rodar uma simulação geométrica exata do tabuleiro como faz um motor clássico.
- **Explicação clara:**
  - Pelo mecanismo de autoatenção (*Self-Attention*), o LLM analisa o contexto (como a string FEN e o histórico) e prevê qual jogada faz mais sentido estatístico com base nos padrões aprendidos.
  - Como ele não "enxerga" o tabuleiro visualmente nem testa todas as casas do trajeto uma a uma, pode sofrer pequenas falhas de percepção espacial — esquecendo que uma peça aliada está no caminho.
- **Evidência do TCC:** No lance 23 da partida de Nível 5 da Série Diagnóstica, o Gemini tentou `23. Qc7#`, mas o próprio Bispo branco em `b7` bloqueava o trajeto da Dama. O sistema barrou o lance, retornou `ok: false` explicando o erro, e a IA corrigiu imediatamente para `23. Qa8#`, vencendo por xeque-mate.

---

## 3. Bloco 2 — Engenharia de Software, React 19 e Rust/WebAssembly

### Q4. Por que usar Rust compilado para WebAssembly em vez de JavaScript puro, Python ou um backend?
- **Resposta direta:** Para ter **desempenho próximo ao nativo direto no navegador**, com **segurança de memória** e **zero dependência de servidor externo**.
- **Explicação clara:**
  - **Vs. JavaScript puro:** buscas em árvore no xadrez avaliam milhares de posições; em WASM o cálculo determinístico é muito mais rápido e previsível.
  - **Vs. servidor backend:** rodar no cliente elimina custo de infraestrutura de servidor para cálculo de jogadas e evita latência de rede entre cada turno do motor (o site funciona inclusive como deploy estático na Vercel).
  - **Por que Rust (e não Go/Python/C++):** Rust não possui *Garbage Collector*, gera binários `.wasm` enxutos, evita erros clássicos de memória de C/C++ em tempo de compilação e possui integração tipada madura com TypeScript via `wasm-pack` e `wasm-bindgen`.
- **Evidência do TCC:** Os dois motores (`engine/` em Jogo da Velha e `engine-chess/` no Xadrez) rodam integralmente no navegador sem travar a interface React, integrados via `src/lib/wasmEngine.ts` e `src/lib/chessEngine.ts`.

---

### Q5. Por que usar `chess.js` no front-end e `cozy-chess` no Rust? Isso não é redundante?
- **Resposta direta:** Não é redundante porque eles atuam em **camadas e papéis diferentes**: o `chess.js` gerencia o **domínio oficial da partida na interface/WebMCP**, enquanto o `cozy-chess` serve apenas como **representação ultrarrápida para busca dentro do motor WASM**.
- **Explicação clara:**
  - **No front-end (`chess.js`):** valida cada jogada feita por humanos ou pelo agente via WebMCP seguindo as leis da FIDE, gera o estado completo para a tela (notação SAN/FEN, xeque, empates por material insuficiente/repetição, promoção de peões) e impede qualquer lance ilegal antes de alterar o estado React.
  - **No motor Rust (`cozy-chess`):** usa *bitboards* de 64 bits em memória para gerar lances legais em altíssima velocidade enquanto o algoritmo Negamax explora milhares de posições futuras.
- **Evidência do TCC:** Essa separação mantém a regra oficial centralizada no Controller React e deixa o módulo Rust focado exclusivamente em receber `FEN + nível` e retornar um único lance `UCI`.

---

### Q6. O que o `cozy-chess` faz pronto e o que foi desenvolvido por você no motor?
- **Resposta direta:** O `cozy-chess` (v0.3.4) fornece **somente a representação do tabuleiro em *bitboards*, leitura/escrita FEN/UCI e geração de lances legais**; toda a **inteligência de decisão e busca** foi implementada no projeto.
- **Explicação clara (deixando nítida sua autoria):**
  - **Biblioteca (`cozy-chess`):** responde *"quais são os movimentos válidos nesta posição?"* e aplica movimentos no *bitboard*.
  - **Implementação própria (`engine/` e `engine-chess/`):**
    - Fase 1: algoritmo **Minimax** do Jogo da Velha.
    - Fase 2: algoritmo de busca **Negamax com poda Alpha-Beta**, ordenação de lances (**MVV-LVA**, xeques, roque e controle central), **avaliação estática** (balanço material, *Piece-Square Tables*, segurança do rei e mobilidade) e o escalonamento dos **5 níveis de profundidade (L1 a L5)**.
- **Evidência do TCC:** Os testes automatizados com `Cargo Test` (`engine-chess/src/lib.rs`) validam desde lances legais iniciais e roque até detecção imediata de xeque-mate (*fools mate* em `d8h4`).

---

### Q7. Como funcionam o Negamax, a poda Alpha-Beta e os níveis L1 a L5 (`1 ply` a `5 plies`)?
- **Resposta direta:** **Negamax** é uma forma simplificada do Minimax que simula jogadas alternadas invertendo o sinal da pontuação a cada turno; a **poda Alpha-Beta** descarta galhos claramente piores sem mudar o resultado; e os níveis **L1 a L5** definem quantos meios-lances (*plies*) à frente o motor enxerga.
- **Explicação clara:**
  - **Negamax:** parte do princípio de que *"minha vantagem é o negativo da vantagem do meu adversário"*, usando uma única função recursiva para Brancas e Pretas.
  - **Poda Alpha-Beta:** se o motor já encontrou uma jogada que garante pelo menos uma pontuação `α` e descobre que outra linha permite ao oponente deixá-lo pior que isso, interrompe a busca naquela linha imediatamente.
  - **Profundidade (`1` a `5 plies`):** *1 ply* significa 1 movimento de um único lado. No **L1 (`1 ply`)** o motor só olha o ganho imediato da própria jogada; no **L5 (`5 plies`)** ele simula 5 movimentos alternados no futuro.
- **Evidência do TCC:** Isso explica exatamente os resultados da Tabela 3: em **L1 e L2** (visão curta), o Gemini venceu **100%**; já em **L4 e L5**, com cálculo de 4 a 5 passos à frente, o aproveitamento caiu para **60%**.

---

### Q8. O que significa "quatro camadas desacopladas" e como o React evita conflitos entre humano, motor e IA?
- **Resposta direta:** Significa separar **Interface**, **Controller de Estado**, **Motor Rust/WASM** e **Comunicação WebMCP/MCP** em blocos independentes que compartilham uma única fonte da verdade no Controller React.
- **Explicação clara:**
  1. **Interface Visual (React 19):** apenas exibe tabuleiro, peças e relógio.
  2. **Controller React (`useTicTacToeController` / `useChessController`):** centraliza estado oficial e regras de turno; tanto um clique do mouse quanto uma tool do agente passam pelas mesmas ações.
  3. **Motor Local (Rust/WASM + `chess.js`):** valida regras e calcula as jogadas do computador.
  4. **Camada WebMCP + Ponte Local:** traduz o estado para JSON e expõe as 16 tools.
- **Mecanismos práticos de estabilidade:**
  - **Global Registry:** evita que re-renderizações do React registrem a mesma tool duas vezes.
  - **`flushSync` (`react-dom`):** força a atualização síncrona da tela antes de devolver a resposta JSON ao agente, garantindo que o estado visual e o retorno do WebMCP nunca fiquem dessincronizados.

---

## 4. Bloco 3 — Segurança e Ponte Local MCP

### Q9. Por que criar uma Ponte Local (`scripts/webmcp-bridge.mjs`) se o WebMCP já existe no navegador?
- **Resposta direta:** Porque o `navigator.modelContext` nativo do WebMCP atende agentes integrados à própria sessão do navegador, mas **clientes MCP desktop/CLI (como o Antigravity via `stdio`) não conseguem enxergar ou chamar diretamente as tools de uma aba do navegador sem uma ponte**.
- **Explicação clara:** A ponte local (`scripts/webmcp-bridge.mjs`) fala **MCP JSON-RPC 2.0 via `stdio`** com o Antigravity e abre um **WebSocket estritamente local** (`ws://127.0.0.1:4318/ws`) para conversar com a aba aberta no navegador — funcionando tanto em `localhost` quanto na página publicada na Vercel.
- **Evidência do TCC:** Todas as 44 partidas da Fase 2 foram executadas de forma estável através dessa Ponte Local conectada ao Antigravity, sem precisar de servidor remoto na internet.

---

### Q10. Não é perigoso um site hospedado na Vercel se conectar à máquina local do usuário (`127.0.0.1:4318`)?
- **Resposta direta:** Esse risco foi mitigado com **seis camadas explícitas de segurança** implementadas tanto no cliente (`src/lib/localWebMcpBridge.ts`) quanto no servidor local (`scripts/webmcp-bridge.mjs`).
- **As 6 camadas reais no código:**
  1. **Zero conexão automática (*opt-in* manual):** a página nunca abre WebSocket ao carregar; o usuário precisa clicar em `Local MCP` e iniciar a conexão manualmente.
  2. **Host travado em `127.0.0.1`:** o front-end fixa `ws://127.0.0.1:<porta>/ws` e o servidor faz bind estrito em `127.0.0.1`, validando `socket.remoteAddress` e header `Host` (bloqueia acesso pela rede LAN e *DNS Rebinding*).
  3. **Allowlist estrita de `Origin` (anti-CSWSH):** só aceita origens locais permitidas ou domínios `https://` explicitamente autorizados via `--allow-origin`.
  4. **Token criptográfico de 192 bits + `crypto.timingSafeEqual`:** enviado no primeiro frame após conectar (nunca na URL), com timeout de 4 segundos e *rate-limit* automático após falhas.
  5. **Bloqueio de CSRF em endpoints HTTP internos:** bloqueia com `403 Forbidden` requisições HTTP com headers de navegador (`Origin` ou `Sec-Fetch-Site`) e exige segredo IPC local (`x-mcp-ipc-secret` com permissão `0600`).
  6. **Allowlist estrita das 16 tools (Zero `eval`):** apenas as ferramentas declaradas dos jogos e navegação são aceitas, com validação de argumentos JSON.

---

## 5. Bloco 4 — Metodologia e Protocolo Experimental

### Q11. Por que começar com o Jogo da Velha (Fase 1) antes do Xadrez (Fase 2)?
- **Resposta direta:** Para usar um domínio simples e controlado (tabuleiro 3×3) como **Prova de Conceito (PoC)** antes de enfrentar a complexidade combinatória e de regras do Xadrez.
- **Explicação clara:** Na Fase 1 validamos se o navegador Chrome Beta descobria e invocava as ferramentas via `navigator.modelContext`, resolvemos bugs reais de engenharia (como registro duplicado de tools e sincronização imediata via `flushSync`) e já identificamos um padrão comportamental importante do LLM: **a tendência a repetir aberturas**.
- **Evidência do TCC:** Essa validação prévia permitiu construir a Fase 2 (MCPChess) sobre uma arquitetura já testada e estável.

---

### Q12. Por que escolher Xadrez em vez de automatizar um sistema corporativo comum (como um formulário ou ERP)?
- **Resposta direta:** Porque o Xadrez é um ambiente clássico de **informação perfeita, regras rígidas e tomada de decisão sequencial de longo prazo**, onde erros de estado comprometem toda a sequência seguinte — ao contrário de tarefas simples como preencher um formulário isolado.
- **Explicação clara:** Além das regras da FIDE (roque, *en passant*, promoção de peão, xeque-mate e empates), o xadrez permitiu colocar o LLM sob **pressão temporal (relógio Fischer)** e medir a força tática de forma gradual contra um motor calibrado de L1 a L5.
- **Evidência do TCC:** O protocolo ainda manteve a semântica do usuário web — a IA operou a interface como se fosse um humano, sem acesso a dicas e respeitando turnos e cronômetro.

---

### Q13. Como garantir que a IA não usou dicas (`get_chess_hint`) e por que o prompt no Antigravity precisava ser detalhado?
- **Resposta direta:** As sessões foram **100% auditadas pelos logs completos** (histórico de chamadas de tools, horários e estados FEN) e orientadas por prompts explícitos informando regras operacionais.
- **Explicação clara:**
  - Um comando vago como *"jogue xadrez"* faz o agente hesitar sobre qual modo configurar, qual cor assumir, se deve esperar o humano ou se pode consultar `get_chess_hint`.
  - Por isso o prompt inicial definia explicitamente: modo (`vs-computer` ou `pvp`), lado do tabuleiro, nível/ritmo, proibição de usar dicas e monitoramento contínuo de turnos até o desfecho.
- **Evidência do TCC:** Nos registros auditados das **44 partidas** (`12h 31m` de jogo ativo), o contador de dicas consultadas foi rigorosamente **0**.

---

### Q14. Como foram escolhidos os 8 jogadores humanos do PvP e o que foi feito com as 5 partidas interrompidas?
- **Resposta direta:** Os 8 participantes reuniram perfis variados (**3 praticantes habituais** de xadrez e **5 jogadores casuais/ocasionais**), e as 5 partidas interrompidas antes do fim no tabuleiro foram **adjudicadas tecnicamente a partir do último estado FEN registrado**.
- **Explicação clara:** Essa composição garantiu testar o agente tanto contra adversários casuais quanto contra jogadores capazes de explorar falhas posicionais (que geraram partidas mais longas e exigentes). Quando uma partida humana precisou ser encerrada antes do xeque-mate, analisou-se a posição FEN final para identificar quem detinha vantagem decisiva — além de manter separados nos relatórios os resultados das 9 partidas concluídas no tabuleiro e o consolidado das 14 partidas.
- **Evidência do TCC:** Somando as 13 partidas Humano vs. IA e 1 partida de auto-jogo (`PVP-G14`), a IA fechou o modo PvP com **78,6% de aproveitamento** na Tabela 3 (**11 vitórias e 3 derrotas**) e **64,3% de vitórias das Pretas** considerando a adjudicação descrita na Seção 4.2.4.

---

## 6. Bloco 5 — Resultados, Métricas e Possíveis "Pegadinhas" da Banca

### Q15. Por que a IA ganhou 100% em L1 e L2 e caiu para 60% em L4 e L5? O LLM mudou de comportamento?
- **Resposta direta:** **Não, o LLM não tem nível e manteve o mesmo comportamento**; o que mudou foi exclusivamente a profundidade de busca do motor adversário em Rust/WASM (de 1 até 5 *plies*).
- **Explicação clara:**
  - Em **L1 (1 ply)** e **L2 (2 plies)**, o motor tem "visão curta": não enxerga combinações táticas médias nem defesas de longo prazo, caindo facilmente em ataques ao centro e ao ponto `f7`.
  - Em **L4 (4 plies)** e **L5 (5 plies)**, o motor já calcula 4 a 5 movimentos à frente, punindo distrações posicionais do LLM e forçando partidas bem mais longas (média de **48,4 lances** no L5).
- **Evidência do TCC:** Mesmo contra o nível máximo (L5), a IA venceu **3 de 5 partidas** (60% de aproveitamento) e fechou a bateria `vs-computer` com **78,0% de aproveitamento geral**.

---

### Q16. No modo PvP não existe nível do motor; então por que a latência variou tanto entre partidas (de ~4,9 s em G1 até ~10,2 s em G11)?
- **Resposta direta:** Porque no modo PvP o tempo de resposta da ferramenta reflete **a complexidade das posições impostas pelos humanos, o acúmulo de contexto ao longo da sessão e a variabilidade da API do modelo** — não um nível do computador.
- **Explicação clara:** Jogadores humanos experientes criam posições táticas menos óbvias, levando o modelo a gastar mais raciocínio antes de chamar `play_chess_move`. Além disso, em sessões longas, o histórico de contexto acumulado cresce e o próprio tempo de resposta da API na nuvem oscila.
- **Evidência do TCC:** Isso foi confirmado pela partida de **auto-jogo imparcial (`PVP-G14`)**, onde não havia espera humana e nem motor Rust, mas a latência média ainda ficou em **7.899 ms** (e **10,5 s** por meio-lance completo).

---

### Q17. Por que a IA perdeu por tempo na partida `PVP-G5` (ritmo 10+0) mesmo estando com +22 de vantagem material?
- **Resposta direta:** Porque a **latência média de inferência do LLM** (entre **6,2 s e 11,1 s** por lance na bateria `vs-computer` e **7,3 s** em média no PvP) somada ao ciclo de ida e volta consumiu os 10 minutos sem incremento antes do xeque-mate.
- **Explicação clara:** Diferente do motor em Rust que decide em frações de segundo, cada decisão do LLM envolve envio de contexto, geração de raciocínio na nuvem e invocação da ferramenta. Em um ritmo `10+0` (sem incremento Fischer por lance), o relógio não recupera tempo a cada jogada.
- **Evidência do TCC:** Esse resultado empírico fundamenta uma das principais limitações registradas nas Considerações Finais: **LLMs atuais via WebMCP funcionam muito bem em tempo livre (*unlimited*) ou ritmos longos com incremento Fischer**, mas são inviáveis em ritmos rápidos como Bullet (`1+0`) ou Blitz curto (`3+0`).

---

### Q18. Por que houve partidas 100% idênticas em L2, L3 e L4 (métricas LCP e Jaccard), e o que mostrou o caso `L5-G4` vs. `L5-G5`?
- **Resposta direta:** Porque o motor Rust/WASM é **100% determinístico (entropia zero)** — para uma mesma posição sempre devolve o mesmo lance — e o LLM também apresentou **baixa variabilidade nas aberturas**, repetindo as mesmas sequências iniciais.
- **Explicação clara:**
  - **LCP (*Longest Common Prefix*)** mede quantas jogadas iniciais exatas se repetiram na mesma ordem; **Índice de Jaccard** mede a sobreposição geral dos lances entre partidas.
  - Em `L2-G2` e `L2-G3` repetiram-se **57 plies** idênticos até o mate; em `L3-G1` e `L3-G3`, **69 plies**; e em `L4-G1` e `L4-G5`, **25 plies** (ambas vencidas com o Sacrifício do Presente Grego `7. Bxh7+!`).
  - **Destaque de `L5-G4` vs. `L5-G5`:** ambas seguiram idênticas pelos primeiros **30 meios-lances**, mas em `L5-G5` a IA evitou o erro grave `16. exf6??` (que causou a derrota em `L5-G4`) e escolheu `16. Qd6!`, vencendo a partida.

---

### Q19. Como explicar o episódio de autocorreção ao vivo no lance 23 (Série Diagnóstica L5) e o erro de parâmetro no PvP?
- **Resposta direta:** Eles demonstram na prática o valor de **contratos JSON Schema rígidos e mensagens de erro semânticas**: quando o modelo erra (seja na regra do jogo ou no formato da chamada), o sistema protege o estado e devolve o contexto para autocorreção imediata.
- **Os dois casos reais do TCC:**
  1. **Erro espacial (Série Diagnóstica):** em **187 lances**, houve apenas **2 rejeições** (98,9% de acerto direto), ambas por tentar passar a Dama por cima de uma peça própria (`21. Qxe5` em L4 bloqueada pelo Cavalo em `d4`, corrigida para `21. Nf3`; e `23. Qc7#` em L5 bloqueada pelo Bispo em `b7`, corrigida para `23. Qa8#` — **100% de autocorreção**).
  2. **Erro de formato no PvP:** um subagente experimental (`CHAT-CC7E`) enviou `{"move": "e7e5"}` em vez do contrato tipado `{ fromSquare: "e7", toSquare: "e5" }`; o esquema rígido bloqueou a chamada mal formada antes de afetar o tabuleiro.

---

### Q20. Qual a diferença entre a latência da ferramenta WebMCP (~6,2–11,1 s) e o ciclo completo por lance (~24–42 s)?
- **Resposta direta:** A latência de **6,2–11,1 s** mede apenas a **execução da chamada da ferramenta** (decisão do lance + envio via WebMCP + atualização da tela), enquanto **24–42 s** representa o **ciclo completo do turno** entre uma jogada e a próxima (incluindo consultas de estado e espera entre turnos no ambiente do agente).
- **Evidência do TCC:** Na Tabela 1 e na Figura 15 ficam claros os dois recortes, mostrando que o atraso do WebSocket local e do motor Rust/WASM é desprezível frente ao tempo de inferência do próprio LLM.

---

## 7. Bloco 6 — Limitações, Impacto Prático e Trabalhos Futuros

### Q21. Qual a aplicação prática dessa arquitetura fora de jogos de tabuleiro?
- **Resposta direta:** O xadrez foi o laboratório experimental, mas a arquitetura (**ReactJS + regras determinísticas no cliente + contratos WebMCP**) se aplica diretamente a **sistemas web corporativos e acadêmicos**.
- **Exemplos concretos:** planilhas interativas, sistemas de gestão acadêmica, fluxos financeiros ou formulários complexos com múltiplas validações. Em vez de agentes clicarem cegamente na tela, a própria aplicação expõe ferramentas seguras com validação rígida e mensagens claras de erro para o agente preencher, consultar ou corrigir operações sob supervisão humana.

---

### Q22. Quais são as principais limitações atuais e os próximos passos do projeto?
- **Limitações atuais:**
  1. Suporte nativo ao WebMCP ainda experimental (Chrome Beta 146+ com flags).
  2. Clientes MCP desktop exigem uma ponte local intermediária (nosso bridge WebSocket).
  3. Latência dos LLMs (segundos por jogada) inviabiliza cadências de tempo muito rápidas.
- **Trabalhos futuros mapeados:**
  1. **Confrontos multiagente (`LLM vs. LLM`):** estender a Ponte Local para colocar modelos em nuvem contra modelos locais (ex.: via Ollama) jogando entre si.
  2. **Evolução do motor Rust/WASM:** adicionar *Iterative Deepening*, Tabelas de Transposição com *hashing* de Zobrist, *Quiescence Search* e livros de abertura.
  3. **Engenharia de contexto e hiperparâmetros:** testar variação de temperatura, modelos focados em raciocínio (*reasoning models*) e envio explícito de listas de lances legais.
  4. **Aplicação corporativa:** validar o mesmo padrão arquitetural em sistemas web reais fora do domínio de jogos.

---

## 8. Glossário Relâmpago (Cola de 1 Linha para a Banca)

| Termo | Explicação simples em 1 linha |
| :--- | :--- |
| **FEN** | Linha de texto que fotografa a posição completa do tabuleiro e o turno atual. |
| **UCI** | Formato de coordenada do lance (`origem` + `destino`, ex.: `e2e4`, `e7e8q`). |
| **SAN** | Notação algébrica humana usada na interface e análises (ex.: `Qa8#`, `Bxh7+`). |
| **ply / plies** | 1 movimento de um único jogador (1 meio-lance); define o horizonte de busca do motor. |
| **Bitboard** | Representação do tabuleiro em inteiros de 64 bits (1 bit por casa) para buscas rápidas. |
| **Negamax** | Versão simplificada do Minimax que usa a mesma função invertendo o sinal a cada turno. |
| **Poda Alpha-Beta** | Otimização que corta ramos da árvore piores que opções já garantidas, sem perder exatidão. |
| **MVV-LVA** | Heurística de ordenação que testa primeiro capturas de peças valiosas por peças mais baratas. |
| **PST** | *Piece-Square Tables*: tabelas que dão bônus ou penalidade conforme a casa onde a peça está. |
| **LCP** | *Longest Common Prefix*: número de lances iniciais idênticos na mesma ordem entre duas partidas. |
| **Índice de Jaccard** | Métrica de 0 a 1 que mede o quanto duas partidas compartilham os mesmos lances no total. |
| **`flushSync`** | Recurso do React que força a atualização imediata do DOM antes de responder ao agente. |
| **Loopback** | Interface de rede restrita à própria máquina (`127.0.0.1`), inacessível pela internet/Wi-Fi. |
| **CSWSH** | *Cross-Site WebSocket Hijacking*: ataque onde um site malicioso tenta usar o WebSocket local; bloqueado pela allowlist de `Origin` + token. |
| **Incremento Fischer** | Relógio que soma segundos extras ao jogador imediatamente após cada lance válido (ex.: `15+10`). |
| **Quiescence Search** | Extensão da busca em capturas/xeques para evitar que o motor pare de calcular no meio de uma troca de peças. |
