import { useState, useEffect } from 'react';
import { AppNav } from '../components/AppNav';

const demoVideos = import.meta.glob('../../img-video/*.mp4', {
  eager: true,
  import: 'default',
}) as Record<string, string>;
const demoVideo = Object.values(demoVideos)[0];

type Slide = {
  eyebrow: string;
  title: string;
  content: React.ReactNode;
};

export function SlidesPage() {
  const [currentSlide, setCurrentSlide] = useState(0);

  const slides: Slide[] = [
    // Slide 1: Cover
    {
      eyebrow: "trabalho de conclusão de curso",
      title: "MCPChess",
      content: (
        <div className="flex flex-col items-center justify-center text-center py-4">
          <div className="status-note px-6 py-2.5 mb-4 bg-[#fffdf8] text-xs font-semibold uppercase tracking-wider text-black/60 shadow-sm max-w-fit">
            Ciência da Computação — IFSULDEMINAS
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[color:var(--ink)] leading-tight max-w-2xl lowercase mt-2">
            Um estudo de caso sobre a tomada de decisão sequencial de LLMs via WebMCP em aplicações ReactJS
          </h2>
          <div className="mt-4 p-2 bg-amber-100/50 rounded border border-amber-200/60 max-w-lg text-[10px] font-mono text-[color:var(--chess-dark)] uppercase tracking-wider">
            Foco: Interoperabilidade entre IAs e Ambientes Web via WebMCP
          </div>
          
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-lg text-left border-t border-[color:var(--paper-dark)] pt-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-black/50 font-semibold">Discente</p>
              <p className="font-bold text-[color:var(--ink)] mt-1">Alice Barros Pereira</p>
              <p className="text-xs text-black/60">alice.pereira@alunos.ifsuldeminas.edu.br</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-black/50 font-semibold">Orientadora</p>
              <p className="font-bold text-[color:var(--ink)] mt-1">Profª. Drª. Aline Marques Del Valle</p>
              <p className="text-xs text-black/60">aline.valle@ifsuldeminas.edu.br</p>
            </div>
          </div>
          
          <p className="text-xs text-black/40 mt-6 font-mono">Muzambinho – MG, 2026</p>
        </div>
      )
    },
    // Slide 2: Objeto de Estudo (WebMCP)
    {
      eyebrow: "objeto de estudo central",
      title: "O que é o WebMCP?",
      content: (
        <div className="space-y-3 text-sm sm:text-base">
          <p className="leading-relaxed text-xs sm:text-sm">
            O <strong>WebMCP (Web Model Context Protocol)</strong> é uma proposta de padrão web (implementada no Google Chrome <code>146+</code> via <code>navigator.modelContext</code>) que permite que páginas web publiquem <strong>ferramentas estruturadas (Tools)</strong> em JavaScript diretamente para agentes de IA no navegador — substituindo o <em>screen-scraping</em> por um contrato explícito baseado em <strong>Descoberta</strong>, <strong>JSON Schemas</strong> e <strong>Estado Compartilhado</strong>.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2 text-xs">
            <div className="status-note p-3 bg-[#fffdf8] rounded border-l-4 border-amber-500 rotate-[-1deg]">
              <span className="font-bold text-amber-700 block mb-1">1. Descoberta (Discovery)</span>
              A página declara exatamente quais ações suporta (ex.: <code>play_chess_move</code>, <code>get_legal_moves</code>) sem que a IA precise "adivinhar" botões na tela.
            </div>
            <div className="status-note p-3 bg-[#fffdf8] rounded border-l-4 border-orange-500 rotate-[1.5deg]">
              <span className="font-bold text-orange-700 block mb-1">2. Contrato JSON Schema</span>
              Define tipos estritos de entrada e saída (casas <code>a1..h8</code>, cores, níveis), reduzindo alucinações e erros de parâmetros do modelo.
            </div>
            <div className="status-note p-3 bg-[#fffdf8] rounded border-l-4 border-yellow-500 rotate-[-1deg]">
              <span className="font-bold text-yellow-700 block mb-1">3. Estado Sincronizado</span>
              O agente lê o estado vivo do React (tabuleiro, turno e relógio) e atua na mesma aba via Chrome Built-in AI ou Ponte Local <code>127.0.0.1</code>.
            </div>
          </div>
        </div>
      )
    },
    // Slide 3: Introdução e Justificativa
    {
      eyebrow: "1. introdução & justificativa",
      title: "Por que substituir o Web Scraping pelo WebMCP?",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <p className="leading-relaxed">
            Hoje, agentes na web usam <strong>Web Scraping</strong> (leitura de HTML/CSS ou capturas de tela via servidores externos). Qualquer mudança visual quebra o agente, além de gerar alta latência e custo de rede.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1 text-xs">
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[-0.5deg]">
              <span className="font-bold text-[color:var(--marker-x)] block mb-1">LLMs, SLMs &amp; Privacidade Local</span>
              Enquanto <strong>LLMs</strong> (<em>Large Language Models</em>) rodam na nuvem, <strong>SLMs</strong> (<em>Small Language Models</em>, como o <strong>Gemini Nano</strong> embutido no Chrome) e motores <strong>WebAssembly</strong> rodam direto na máquina do usuário com latência zero.
            </div>
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[1deg]">
              <span className="font-bold text-[color:var(--marker-o)] block mb-1">Interação Direta via Contrato</span>
              Com o <strong>WebMCP</strong>, a IA não clica em coordenadas cegas no <strong>DOM</strong> (<em>Document Object Model</em> — a árvore HTML da página): ela invoca funções validadas pelo controller do React.
            </div>
          </div>
        </div>
      )
    },
    // Slide 4: Caracterização do Problema
    {
      eyebrow: "2. caracterização do problema",
      title: "Decisão Sequencial & Conceitos do Xadrez",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <p className="leading-relaxed">
            <strong>Decisão Sequencial</strong> é o problema em que cada escolha altera permanentemente o estado futuro. LLMs são <strong>probabilísticos</strong> (preveem o próximo token de texto), enquanto jogos de estratégia exigem precisão lógica estrita.
          </p>
          
          <div className="cardboard-board p-3.5 rounded-lg bg-[color:var(--paper-kraft)] border border-[color:var(--paper-edge)] shadow-inner text-[color:var(--ink)] text-xs">
            <h4 className="font-bold uppercase tracking-wider mb-1">Conceitos Fundamentais do Nosso Cenário de Teste:</h4>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Jogo de Informação Perfeita:</strong> Nenhuma informação é oculta; ambos os lados enxergam 100% do estado da partida.</li>
              <li><strong>Notação FEN (<em>Forsyth-Edwards Notation</em>):</strong> String padrão que descreve toda a posição do tabuleiro, turno, roque e <em>en passant</em> em uma linha.</li>
              <li><strong>Relógio Oficial FIDE &amp; Incremento Fischer:</strong> Cronômetro duplo que alterna a vez a cada lance e soma segundos extras (ex.: <code>3+2</code> = 3 min + 2s por lance).</li>
            </ul>
          </div>
        </div>
      )
    },
    // Slide 5: Objetivos
    {
      eyebrow: "3. objetivos do projeto",
      title: "Objetivo Geral & Específicos",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <div className="p-3 bg-[#fffdf8] rounded border border-amber-300/80 shadow-sm">
            <span className="font-bold text-amber-800 uppercase block text-[11px] mb-1">Objetivo Geral</span>
            Analisar a capacidade de tomada de decisão sequencial de modelos de linguagem (LLMs/SLMs) integrados via protocolo <strong>WebMCP</strong> em uma aplicação ReactJS com motores analíticos em <strong>WebAssembly</strong>.
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] leading-relaxed">
            <div>
              <span className="font-bold text-[color:var(--marker-x)] block mb-1">Objetivos Específicos (1-2)</span>
              <ul className="list-decimal pl-4 space-y-1 text-black/85">
                <li>Desenvolver aplicação em React + TypeScript unindo regras oficiais (<code>chess.js</code> + Relógio FIDE) e motores em Rust compilados para WebAssembly.</li>
                <li>Publicar estados e ações da interface como <strong>Tools WebMCP</strong> imperativas e via Ponte Local MCP.</li>
              </ul>
            </div>
            <div>
              <span className="font-bold text-[color:var(--marker-o)] block mb-1">Objetivos Específicos (3-4)</span>
              <ul className="list-decimal pl-4 space-y-1 text-black/85">
                <li>Comparar o comportamento probabilístico de LLMs com a IA analítica (algoritmos <strong>Minimax</strong> e <strong>Negamax Alfa-Beta</strong> em WASM).</li>
                <li>Garantir recuperação de erros semânticos (lances ilegais ou fora de turno) sem interromper a aplicação.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },
    // Slide 6: O que é o MCP (Model Context Protocol)
    {
      eyebrow: "4. referencial teórico",
      title: "O que é o MCP (Model Context Protocol)?",
      content: (
        <div className="space-y-3 text-sm sm:text-base">
          <p className="leading-relaxed text-xs sm:text-sm">
            Antes do WebMCP, a <strong>Anthropic</strong> criou o <strong>MCP</strong>: um protocolo aberto baseado em <strong>JSON-RPC 2.0</strong> (formato leve de troca de mensagens em JSON) que funciona como um "USB-C para IAs", padronizando a conexão entre LLMs e sistemas externos.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1 text-xs">
            <div className="status-note p-3.5 bg-[#fffdf8] shadow-sm rounded-lg border-l-4 border-amber-500 rotate-[-1deg]">
              <h4 className="font-bold uppercase mb-1.5 text-amber-700">Arquitetura Cliente-Servidor</h4>
              <ul className="list-disc pl-4 space-y-1 text-black/75">
                <li><strong>Cliente MCP:</strong> O aplicativo onde a IA vive (ex.: navegador, IDE ou chat) que solicita informações ou ações.</li>
                <li><strong>Servidor MCP:</strong> O programa que expõe funções e dados locais ou remotos para o Cliente.</li>
              </ul>
            </div>
            <div className="status-note p-3.5 bg-[#fffdf8] shadow-sm rounded-lg border-l-4 border-orange-500 rotate-[1deg]">
              <h4 className="font-bold uppercase mb-1.5 text-orange-700">Os 3 Primitivos do MCP</h4>
              <ul className="list-disc pl-4 space-y-1 text-black/75">
                <li><strong>Resources (Recursos):</strong> Dados passivos para leitura (arquivos, estados).</li>
                <li><strong>Tools (Ferramentas):</strong> Funções executáveis que permitem à IA realizar ações.</li>
                <li><strong>Prompts:</strong> Instruções padronizadas para guiar o modelo.</li>
              </ul>
            </div>
          </div>
          <p className="text-[10px] text-black/60 font-mono mt-1 text-center">
            Diferença crucial: O MCP tradicional roda em servidores backend; o <strong>WebMCP</strong> traz essa arquitetura para dentro da página web no navegador.
          </p>
        </div>
      )
    },
    // Slide 7: WebMCP como Ponte de Integração
    {
      eyebrow: "5. referencial teórico & engenharia",
      title: "Como o WebMCP Funciona por Dentro?",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <p className="leading-relaxed">
            A especificação do <strong>WebMCP</strong> oferece duas formas de registrar ferramentas no navegador: a <strong>API Declarativa</strong> (atributos HTML <code>toolname</code> em tags <code>&lt;form&gt;</code>) e a <strong>API Imperativa</strong> (código JavaScript via <code>navigator.modelContext.registerTool</code>).
          </p>
          
          <div className="cardboard-board p-3.5 rounded-xl bg-[color:var(--paper-kraft)] border border-[color:var(--paper-edge)] shadow-inner">
            <h4 className="font-semibold text-xs mb-2 uppercase tracking-wider">Por que escolhemos a API Imperativa + Engenharia Aplicada:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[color:var(--ink)]">
              <div className="bg-[#fffdf8] p-2.5 rounded shadow-sm">
                <strong>API Imperativa + <code>flushSync</code>:</strong> Jogos não são formulários estáticos. Usamos <code>registerTool()</code> em um Registry único e o <code>flushSync</code> (função do React que atualiza a tela imediatamente) antes de devolver o JSON à IA.
              </div>
              <div className="bg-[#fffdf8] p-2.5 rounded shadow-sm">
                <strong>Inspector &amp; Local Bridge (<code>127.0.0.1</code>):</strong> Compatível tanto com a extensão oficial <em>Model Context Tool Inspector</em> do Chrome quanto com nossa ponte WebSocket local autenticada por token de 192 bits.
              </div>
            </div>
          </div>
        </div>
      )
    },
    // Slide 8: Metodologia
    {
      eyebrow: "6. metodologia",
      title: "Arquitetura em 3 Camadas Desacopladas",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <p className="leading-relaxed">
            Para que um humano clicando, o motor WebAssembly ou um agente WebMCP operem sem conflito, criamos <strong>três camadas desacopladas</strong> controladas por uma única máquina de estados (Hook Controller):
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2 text-xs">
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[-1deg]">
              <span className="font-bold text-[color:var(--marker-x)] block mb-1">1. Interface &amp; Relógio (React)</span>
              Componentes visuais, seleção de peças, promoção de peão e o <code>ChessClockBar</code> (relógio oficial com pinos que alternam a cada lance).
            </div>
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[1.5deg]">
              <span className="font-bold text-[color:var(--marker-o)] block mb-1">2. Regra &amp; IA Analítica (WASM)</span>
              A biblioteca <code>chess.js</code> valida as regras da FIDE, enquanto o motor em <strong>Rust/WebAssembly</strong> calcula a melhor jogada matematicamente.
            </div>
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[-2deg]">
              <span className="font-bold text-[color:var(--ink)] block mb-1">3. Camada WebMCP (16 Tools)</span>
              Traduz o estado para JSON estruturado e expõe ferramentas seguras para o agente ler o tabuleiro, pedir dicas e executar jogadas.
            </div>
          </div>
        </div>
      )
    },
    // Slide 9: Fases do Desenvolvimento
    {
      eyebrow: "7. evolução do projeto",
      title: "As 4 Fases do Desenvolvimento",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mt-1">
            <div className="status-note p-3 bg-[#fffdf8] rounded border-l-4 border-green-600 shadow-sm rotate-[-1deg]">
              <h4 className="font-bold text-green-800 uppercase mb-1">Fases 1, 2 e 3 (Concluídas ✓)</h4>
              <ul className="list-disc pl-4 space-y-1 text-black/80">
                <li><strong>Fase 1 (Fev-Abr):</strong> Estudo da especificação do MCP/WebMCP e definição da arquitetura em 3 camadas.</li>
                <li><strong>Fase 2 (Mai-Jul):</strong> Prova de Conceito com Jogo da Velha em React + Motor Minimax em Rust/WASM + WebMCP.</li>
                <li><strong>Fase 3 (Ago-Out):</strong> Xadrez completo (<code>chess.js</code> + WASM Negamax 5 níveis), Relógio Oficial FIDE e Ponte Local MCP.</li>
              </ul>
            </div>
            <div className="status-note p-3 bg-[#fffdf8] rounded border-l-4 border-amber-500 shadow-sm rotate-[1deg]">
              <h4 className="font-bold text-amber-800 uppercase mb-1">Fase 4 (Etapa Atual ▶)</h4>
              <ul className="list-disc pl-4 space-y-1 text-black/80">
                <li><strong>Testes Comparativos:</strong> Avaliação prática de partidas entre LLMs (via WebMCP) e o motor WASM sob diferentes controles de tempo.</li>
                <li><strong>Consolidação &amp; Defesa:</strong> Documentação das métricas de tomada de decisão sequencial e publicação open-source.</li>
              </ul>
            </div>
          </div>
        </div>
      )
    },
    // Slide 10: WebAssembly: O Motor de Regras
    {
      eyebrow: "8. arquitetura técnica",
      title: "O que é WebAssembly (WASM) e o Motor Rust?",
      content: (
        <div className="space-y-3 text-sm sm:text-base">
          <p className="leading-relaxed text-xs sm:text-sm">
            <strong>WebAssembly (WASM)</strong> é um formato binário padrão da W3C que permite rodar código compilado de linguagens como <strong>Rust</strong> dentro do navegador com velocidade próxima à nativa, sem travar a interface do React.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
            <div className="p-3.5 bg-[#fffdf8] rounded-lg border border-[color:var(--paper-dark)] shadow-sm text-xs">
              <h4 className="font-bold text-[color:var(--chess-dark)] uppercase mb-1">Algoritmos Analíticos Compilados</h4>
              <ul className="list-disc pl-4 space-y-1 text-black/75">
                <li><strong>Minimax (Jogo da Velha):</strong> Simula todos os estados até o fim do jogo para escolher a jogada matematicamente perfeita.</li>
                <li><strong>Negamax com Poda Alfa-Beta (Xadrez):</strong> Avalia a árvore de lances até profundidade 5 (crate <code>cozy-chess</code>), descartando ramos ruins (<em>poda alfa-beta</em>).</li>
                <li><strong>Heurísticas:</strong> Valor das peças, capturas vantajosas (<em>MVV-LVA</em>), roque, xeque e domínio do centro.</li>
              </ul>
            </div>
            <div className="p-3.5 bg-[#fffdf8] rounded-lg border border-[color:var(--paper-dark)] shadow-sm text-xs font-mono">
              <h4 className="font-bold text-[color:var(--chess-dark)] uppercase font-sans mb-1">Ponte Rust ➔ WASM ➔ TypeScript</h4>
              <span className="text-[color:var(--marker-x)]">// Recebe FEN e devolve lance em UCI (ex: "e2e4")</span>
              <pre className="mt-1 bg-black/5 p-2 rounded text-[10px] overflow-x-auto">
{`#[wasm_bindgen]
pub fn best_move(fen: &str, level: u8) -> String {
  let board = fen.parse::<Board>().unwrap();
  let mv = find_best_move(&board, depth);
  display_uci_move(&board, mv).to_string()
}`}
              </pre>
            </div>
          </div>
        </div>
      )
    },
    // Slide 11: PoC Jogo da Velha & Evolução para o Xadrez
    {
      eyebrow: "9. implementação & regras oficiais",
      title: "Das Tools WebMCP ao Relógio Oficial FIDE",
      content: (
        <div className="space-y-3 text-sm sm:text-base">
          <p className="leading-relaxed text-xs sm:text-sm">
            Após validar a estabilidade do registro de tools no Jogo da Velha, implementamos o ecossistema completo de Xadrez reproduzindo um torneio real da FIDE:
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mt-1">
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[-1deg]">
              <h4 className="font-bold text-[color:var(--marker-x)] uppercase mb-1">Relógio FIDE em Tempo Real</h4>
              <p className="text-[11px] leading-relaxed text-black/75">
                Pinos mecânicos visuais que alternam o turno a cada lance, somam o <strong>incremento Fischer</strong>, exibem décimos de segundo abaixo de <code>20s</code> e aplicam a regra oficial: se o tempo acabar, mas o oponente não tiver material para dar mate, é <strong>empate técnico</strong>.
              </p>
            </div>
            <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] shadow-sm rotate-[1.5deg]">
              <h4 className="font-bold text-[color:var(--marker-o)] uppercase mb-1">Tools WebMCP Expostas à IA</h4>
              <p className="text-[11px] leading-relaxed text-black/75">
                <code>get_chess_state</code> (lê FEN, placar e relógio), <code>get_legal_moves</code> (lista casas válidas para uma peça), <code>get_chess_hint</code> (consulta o motor WASM), <code>play_chess_move</code> (executa lance) e <code>configure_chess_match</code>.
              </p>
            </div>
          </div>
          
          <div className="status-note p-2.5 bg-[#fffdf8] text-[11px] border-l-4 border-[color:var(--chess-dark)] text-black/80 rotate-[-0.5deg]">
            <strong>Ciclo WebMCP:</strong> IA chama <code>get_chess_state</code> ➔ Verifica <code>get_legal_moves</code> ➔ Envia <code>play_chess_move</code> ➔ Controller valida, atualiza DOM via <code>flushSync</code> e alterna o relógio.
          </div>
        </div>
      )
    },
    // Slide 12: PoC: Resultados de Interoperabilidade com Vídeo Ampliado
    {
      eyebrow: "10. resultados alcançados",
      title: "Resultados & Comportamento da IA",
      content: (
        <div className="space-y-3 text-xs sm:text-sm">
          <p className="leading-relaxed text-[11px] sm:text-xs">
            Os experimentos comprovaram a eficácia do WebMCP e evidenciaram as diferenças entre LLMs probabilísticos e busca analítica em WASM:
          </p>
          
          <div className="flex flex-col gap-2">
            {/* Centered Large Video */}
            <div className="flex flex-col items-center justify-center border border-[color:var(--paper-edge)] rounded-lg bg-[#fffdf8] shadow-sm p-1.5 rotate-[-0.3deg] w-full max-w-2xl mx-auto">
              {demoVideo ? (
                <video
                  src={demoVideo}
                  controls
                  className="rounded w-full max-h-[210px] object-contain"
                  muted
                  loop
                  autoPlay
                />
              ) : (
                <div className="rounded w-full py-10 px-4 text-center text-xs font-mono text-black/60 bg-[color:var(--paper)]">
                  Vídeo de demonstração disponível localmente em <code>img-video/</code>.
                </div>
              )}
              <span className="text-[8px] font-mono mt-1 text-black/40">Demonstração: Agente IA interagindo via WebMCP diretamente com o estado do jogo</span>
            </div>

            {/* Bottom notes side-by-side */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] sm:text-[11px] mt-0.5">
              <div className="p-2 bg-green-50 rounded border-l-3 border-green-500 shadow-sm text-black/85">
                <strong>Vantagens Arquiteturais:</strong> Zero scraping, latência mínima, sincronismo visual imediato e recuperação segura contra jogadas inválidas.
              </div>
              <div className="p-2 bg-red-50 rounded border-l-3 border-[color:var(--marker-x)] shadow-sm text-black/85">
                <strong>Achados Cognitivos:</strong> LLMs compreendem bem o schema das tools, mas dependem da validação de <code>get_legal_moves</code> e dicas WASM em posições táticas críticas.
              </div>
            </div>
          </div>
        </div>
      )
    },
    // Slide 13: Cronograma e Próximos Passos
    {
      eyebrow: "11. conclusão & demonstração ao vivo",
      title: "Conclusão e Demonstração Prática",
      content: (
        <div className="space-y-4 text-sm sm:text-base">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="cardboard-board p-4 rounded-lg bg-[color:var(--paper-kraft)] border border-[color:var(--paper-edge)] shadow-inner text-[color:var(--ink)]">
              <h4 className="font-bold uppercase tracking-wider mb-2">Status do Cronograma:</h4>
              <ul className="space-y-1 font-mono text-[11px]">
                <li><span className="text-green-700 font-bold">✓</span> Fev-Abr: Revisão Bibliográfica &amp; Arquitetura</li>
                <li><span className="text-green-700 font-bold">✓</span> Mai-Jul: PoC Jogo da Velha (React + WASM)</li>
                <li><span className="text-green-700 font-bold">✓</span> Ago-Out: Xadrez Oficial, Relógio FIDE &amp; WebMCP</li>
                <li><span className="text-green-700 font-bold">✓</span> Out-Nov: Ponte Local MCP &amp; Testes Automatizados</li>
                <li><span className="text-[color:var(--marker-x)] font-bold">▶</span> Nov-Dez: Defesa Final &amp; Publicação Científica</li>
              </ul>
            </div>
            
            <div className="space-y-3">
              <h4 className="font-bold uppercase tracking-wider text-[color:var(--ink)]">Contribuições &amp; Demo ao Vivo:</h4>
              <p className="text-xs text-black/80 leading-relaxed">
                O ecossistema open-source comprova a viabilidade de interfaces Web <em>AI-Ready</em> com React, Rust/WASM e WebMCP, com resultados voltados à <strong>Jornada Científica e Tecnológica do IFSULDEMINAS</strong>.
              </p>
              <div className="p-3 bg-[#fffdf8] rounded border border-[color:var(--paper-dark)] text-[10px] text-center font-mono">
                ▶ A seguir (3 min): Demonstração ao vivo — Jogo da Velha, Xadrez com Relógio FIDE e Agente MCP.
              </div>
            </div>
          </div>
        </div>
      )
    }
  ];

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setCurrentSlide((prev) => Math.min(prev + 1, slides.length - 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentSlide((prev) => Math.max(prev - 1, 0));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slides.length]);

  return (
    <div className="slides-container relative flex min-h-dvh items-center justify-center overflow-x-hidden px-4 py-10 text-[color:var(--ink)] sm:px-6 lg:px-8">
      {/* Local styles block to guarantee 100% style independence */}
      <style>{`
        .slides-container {
          --paper-bg: #eaddca;
          --paper-kraft: #dcc5a1;
          --paper-dark: #b89b74;
          --paper-edge: #9c8463;
          --surface: #fff9f0;
          --ink: #443c34;
          --marker-x: #ff6b6b;
          --marker-o: #4ecdc4;
          --chess-dark: #8f633f;
          --shadow-soft: rgba(0, 0, 0, 0.15);
          font-family: 'Fredoka', ui-sans-serif, system-ui, sans-serif;
          color: var(--ink);
          background-color: var(--paper-bg);
          background-image: radial-gradient(circle at 2px 2px, rgba(0, 0, 0, 0.05) 1px, transparent 0);
          background-size: 40px 40px;
        }

        .slides-grain {
          position: fixed;
          inset: 0;
          pointer-events: none;
          opacity: 0.28;
          mix-blend-mode: multiply;
          background-image: radial-gradient(rgba(0, 0, 0, 0.12) 0.7px, transparent 0.7px);
          background-size: 9px 9px;
          z-index: 1;
        }

        .slides-assemblage {
          position: relative;
          isolation: isolate;
          z-index: 2;
          transform: rotate(-1deg);
        }

        @media (max-width: 767px) {
          .slides-assemblage {
            transform: none;
          }
        }

        .slides-scrap-title {
          position: relative;
          border-radius: 4px;
          background: var(--surface);
          box-shadow: 3px 3px 0 var(--shadow-soft);
          transform: rotate(2deg);
        }

        .slides-cardboard {
          position: relative;
          width: 100%;
          padding: 1.5rem;
          border-radius: 1.25rem;
          background: var(--paper-kraft);
          box-shadow:
            0 12px 0 var(--paper-dark),
            0 18px 32px rgba(0, 0, 0, 0.11);
        }

        .slides-cardboard::before {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.12);
          pointer-events: none;
        }

        .slides-btn {
          border: 0;
          border-radius: 6px;
          background: var(--paper-kraft);
          color: var(--ink);
          box-shadow: 0 4px 0 var(--paper-dark);
          min-height: 2.75rem;
          min-width: 8rem;
          padding: 0.75rem 1.25rem;
          font-size: 0.875rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.14em;
          cursor: pointer;
          transition: transform 150ms ease-out, box-shadow 150ms ease-out, background-color 150ms ease-out;
        }

        .slides-btn--secondary {
          background: var(--surface);
          box-shadow: 0 4px 0 rgba(110, 95, 74, 0.24);
        }

        .slides-btn:active {
          transform: translateY(2px);
          box-shadow: 0 2px 0 var(--paper-dark);
        }

        .slides-btn--secondary:active {
          box-shadow: 0 2px 0 rgba(110, 95, 74, 0.24);
        }

        .slides-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: none !important;
          box-shadow: 0 4px 0 var(--paper-dark) !important;
        }

        .slides-btn--secondary:disabled {
          box-shadow: 0 4px 0 rgba(110, 95, 74, 0.24) !important;
        }

        @media (hover: hover) and (pointer: fine) {
          .slides-btn:not(:disabled):hover {
            transform: translateY(-1px);
          }
        }
      `}</style>
      
      <div aria-hidden="true" className="slides-grain" />

      <main className="slides-assemblage flex w-full max-w-3xl flex-col items-center gap-6 sm:gap-8">
        <AppNav />

        <header className="slides-scrap-title px-7 py-3 sm:px-10 sm:py-4 self-center text-center">
          <p className="text-[0.65rem] font-medium uppercase tracking-[0.26em] text-black/55">
            {slides[currentSlide].eyebrow}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold lowercase">
            {slides[currentSlide].title}
          </h1>
        </header>

        <div className="w-full flex flex-col items-center gap-6">
          {/* Main Card Container */}
          <div className="slides-cardboard min-h-[22rem] flex flex-col justify-between">
            <div className="relative z-10 flex-grow flex flex-col justify-center">
              {slides[currentSlide].content}
            </div>
            
            {/* Footer inside Card */}
            <div className="mt-6 pt-4 border-t border-[color:var(--paper-dark)] flex items-center justify-between text-xs font-mono text-black/50">
              <span>Alice Barros Pereira</span>
              <span>slide {currentSlide + 1} de {slides.length}</span>
              <span className="hidden sm:inline">TCC - Ciência da Computação</span>
            </div>
          </div>

          {/* Navigation Buttons and Indicators */}
          <div className="flex flex-col items-center gap-4 w-full">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setCurrentSlide((prev) => Math.max(prev - 1, 0))}
                disabled={currentSlide === 0}
                className="slides-btn slides-btn--secondary"
              >
                Anterior
              </button>
              
              <button 
                onClick={() => setCurrentSlide((prev) => Math.min(prev + 1, slides.length - 1))}
                disabled={currentSlide === slides.length - 1}
                className="slides-btn"
              >
                Próximo
              </button>
            </div>

            {/* Dots Indicator */}
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-xs sm:max-w-md">
              {slides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`w-3 h-3 rounded-full border border-[color:var(--paper-edge)] transition-all ${
                    currentSlide === index 
                      ? "bg-[color:var(--marker-x)] scale-110 shadow-sm" 
                      : "bg-[color:var(--surface)] hover:bg-[color:var(--paper-kraft)]"
                  }`}
                  aria-label={`Ir para slide ${index + 1}`}
                />
              ))}
            </div>

            <div className="text-[10px] font-mono text-black/40 mt-1">
              Dica: Use as setas do teclado (← / →) ou Barra de Espaço para navegar.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
