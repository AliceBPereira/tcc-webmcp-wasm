# Localhost-Only WebMCP Bridge (Antigravity ↔ Browser Tab)

Esta implementação conecta o **Antigravity** às tools **WebMCP** do **Jogo da Velha** (`/`) e do **Xadrez** (`/chess`) sem utilizar nenhum servidor público na internet — mesmo quando você acessa o frontend publicado na **Vercel**.

---

## 1. Arquitetura e Garantias de Segurança

```text
[Vercel (HTTPS estático)]
   │  Apenas HTML/JS/WASM estáticos (zero servidor remoto de controle)
   ▼
[Aba do Navegador na SUA máquina]
   │  Opt-in manual no popup "Local MCP" + Permissão de Rede Local do Chrome
   ▼  ws://127.0.0.1:4318/ws
[scripts/webmcp-bridge.mjs (bind estrito em 127.0.0.1)]
   ▲
   │  MCP JSON-RPC 2.0 (stdio)
[Antigravity]
```

### Camadas de validação implementadas
1. **Zero conexão automática (Opt-in explícito):** A página nunca abre `WebSocket` sozinha ao carregar. Visitantes comuns na Vercel nunca recebem prompts de rede local nem tentam conectar em `127.0.0.1`.
2. **Host travado em `127.0.0.1` no cliente e no servidor:**
   - No frontend ([`localWebMcpBridge.ts`](../src/lib/localWebMcpBridge.ts)), o destino é fixo em `ws://127.0.0.1:<porta>/ws` (portas `1024..65535`), impedindo redirecionamento para servidores externos.
   - No servidor ([`webmcp-bridge.mjs`](../scripts/webmcp-bridge.mjs)), o `http.Server` faz bind exclusivamente em `'127.0.0.1'` e valida `socket.remoteAddress` + header `Host` (proteção contra acesso via Wi-Fi/LAN e *DNS Rebinding*).
3. **Allowlist estrita de `Origin` (anti-CSWSH):**
   - Por padrão, apenas `http://localhost:5173` / `http://127.0.0.1:5173` (e `4173`) são aceitos.
   - Para usar a partir de um deploy na Vercel, você autoriza explicitamente o seu domínio `https://` com `--allow-origin https://seu-app.vercel.app` (origens externas `http://` sem TLS são recusadas).
4. **Token criptográfico de pareamento (`192 bits` + `crypto.timingSafeEqual`):**
   - Enviado apenas no primeiro frame pós-conexão (`{ type: "auth", token }`), nunca na query string da URL.
   - Timeout de autenticação de 4 segundos e *rate-limit* automático após tentativas inválidas.
5. **Bloqueio de CSRF em endpoints HTTP internos (`/mcp`, `/health`, `/admin/*`):**
   - Qualquer requisição HTTP contendo headers de navegador (`Origin` ou `Sec-Fetch-Site`) é bloqueada com `403 Forbidden`, além de exigir segredo IPC local (`x-mcp-ipc-secret` com permissão `0600`).
6. **Allowlist estrita de Tools (Zero `eval`):**
   - Apenas as 16 tools declaradas dos jogos e navegação de rota são aceitas, com validação de argumentos JSON.

---

## 2. Como Testar Localmente (`localhost:5173`)

1. Suba o servidor local de desenvolvimento:
   ```bash
   npm run dev
   ```
2. Em outro terminal, inicie (ou inspecione) o bridge MCP local para ver o **Pairing Token**:
   ```bash
   npm run mcp:bridge
   ```
   *(Se o Antigravity já tiver iniciado o daemon automaticamente via plugin `.agents/plugins/cardboard-games-webmcp`, esse comando se conecta ao daemon ativo e exibe o mesmo token!)*
3. No navegador (`http://localhost:5173` ou `http://localhost:5173/chess`), clique em **`Local MCP`** na barra superior.
4. Cole o **Pairing Token** exibido no terminal e clique em **`Connect 127.0.0.1`**.

---

## 3. Como Testar a Partir do Deploy na Vercel (`https://...vercel.app`)

1. Abra a URL `https://seu-deploy.vercel.app` no Chrome da **sua máquina**.
2. Clique em **`Local MCP`** na barra superior — o popup já mostrará o comando exato com a sua `Origin`, por exemplo:
   ```bash
   npm run mcp:bridge -- --allow-origin https://seu-deploy.vercel.app
   ```
3. Rode esse comando no terminal da sua máquina, copie o **Pairing Token**, cole no popup e clique em **`Connect 127.0.0.1`**.
4. O Chrome exibirá o popup nativo de **Local Network Access** perguntando se permite que o site acesse dispositivos na rede local — clique em **Permitir (Allow)**.
5. Pronto: o Antigravity local controla e joga Xadrez e Jogo da Velha na sua aba da Vercel, sem nenhum servidor exposto na internet.
