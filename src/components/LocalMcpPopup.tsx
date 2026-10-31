import { useEffect, useId, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  DEFAULT_LOCAL_BRIDGE_PORT,
  buildLoopbackWsUrl,
  connectToLocalBridge,
  disconnectLocalBridge,
  useLocalWebMcpBridgeState,
} from '../lib/localWebMcpBridge';
import { cn } from '../lib/cn';
import { PaperButton } from './PaperButton';

type LocalMcpPopupProps = {
  isOpen: boolean;
  onClose: () => void;
};

function isRemoteHttpsOrigin() {
  if (typeof window === 'undefined') {
    return false;
  }
  const { protocol, hostname } = window.location;
  return protocol === 'https:' && hostname !== 'localhost' && hostname !== '127.0.0.1';
}

export function LocalMcpTriggerButton({ onOpen }: { onOpen: () => void }) {
  const bridge = useLocalWebMcpBridgeState();

  const statusDotClass =
    bridge.status === 'connected'
      ? 'bg-[color:var(--marker-o)] shadow-[0_0_0_2px_rgba(78,205,196,0.28)]'
      : bridge.status === 'connecting'
        ? 'bg-amber-500'
        : bridge.status === 'error'
          ? 'bg-[color:var(--marker-x)] shadow-[0_0_0_2px_rgba(255,107,107,0.25)]'
          : 'bg-black/30';

  const label =
    bridge.status === 'connected'
      ? 'MCP: 127.0.0.1'
      : bridge.status === 'connecting'
        ? 'MCP: Pairing'
        : bridge.status === 'error'
          ? 'MCP: Check'
          : 'Local MCP';

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className={cn(
        'paper-choice flex min-h-11 min-w-[10.5rem] items-center justify-center gap-2 px-4 py-3 text-[0.72rem] font-semibold uppercase tracking-[0.14em] [font-variant-numeric:tabular-nums]',
        bridge.status === 'connected' && 'paper-choice--active',
      )}
    >
      <span aria-hidden="true" className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full', statusDotClass)} />
      <span>{label}</span>
    </button>
  );
}

export function LocalMcpPopup({ isOpen, onClose }: LocalMcpPopupProps) {
  const bridge = useLocalWebMcpBridgeState();
  const titleId = useId();
  const portInputId = useId();
  const tokenInputId = useId();

  const [portInput, setPortInput] = useState(() => String(bridge.port || DEFAULT_LOCAL_BRIDGE_PORT));
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [copiedCommand, setCopiedCommand] = useState(false);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const remoteHttps = isRemoteHttpsOrigin();
  const recommendedCommand = remoteHttps
    ? `npm run mcp:bridge -- --allow-origin ${currentOrigin}`
    : 'npm run mcp:bridge';

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const parsedPort = Number(portInput) || DEFAULT_LOCAL_BRIDGE_PORT;
  const previewEndpoint = buildLoopbackWsUrl(parsedPort);

  const handleConnectSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    connectToLocalBridge({
      port: Number(portInput),
      token: tokenInput,
    });
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(recommendedCommand);
      setCopiedCommand(true);
      window.setTimeout(() => setCopiedCommand(false), 1800);
    } catch {
      setCopiedCommand(false);
    }
  };

  const handleDisconnect = () => {
    disconnectLocalBridge();
    setTokenInput('');
  };

  return createPortal(
    <div
      className="feedback-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="feedback-modal mcp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[0.66rem] uppercase tracking-[0.18em] text-black/60">
              localhost-only security bridge
            </p>
            <h2 id={titleId} className="mt-1 text-2xl font-semibold lowercase leading-tight text-[color:var(--ink)]">
              pair local antigravity agent
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close local MCP pairing popup"
            className="paper-choice min-h-11 min-w-11 px-3 text-xs font-bold"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-black/10 bg-[color:var(--surface)] px-3.5 py-3 font-mono text-[0.7rem] leading-relaxed text-black/75">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="font-bold uppercase tracking-[0.1em] text-black/60">Locked target</span>
            <span className="[font-variant-numeric:tabular-nums] font-semibold text-[color:var(--ink)]">
              {previewEndpoint}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
            <span className="font-bold uppercase tracking-[0.1em] text-black/60">Page origin</span>
            <span className="break-all text-black/75">{currentOrigin}</span>
          </div>
          <p className="mt-2 border-t border-black/10 pt-2 text-[0.67rem] text-black/65">
            No public relay server is used. Traffic stays inside your OS loopback interface (127.0.0.1) and requires an
            Origin allowlist check plus your one-time pairing token.
          </p>
          {remoteHttps ? (
            <p className="mt-2 rounded bg-amber-500/15 px-2.5 py-1.5 text-[0.67rem] font-semibold text-[color:var(--ink)]">
              HTTPS deployment detected: when you click Connect, Chrome will show a Local Network Access popup. Click
              Allow so this tab can reach your own 127.0.0.1 bridge.
            </p>
          ) : null}
        </div>

        <div className="mt-4 rounded-lg border border-black/10 bg-black/[0.03] px-3.5 py-2.5 font-mono text-[0.68rem]">
          <div className="flex items-center justify-between gap-2">
            <span className="uppercase tracking-[0.12em] text-black/60">1. Run on your machine</span>
            <button
              type="button"
              onClick={handleCopyCommand}
              className="paper-choice min-h-11 px-3 py-1.5 text-[0.66rem]"
            >
              {copiedCommand ? 'Copied' : 'Copy command'}
            </button>
          </div>
          <code className="mt-1.5 block overflow-x-auto whitespace-nowrap rounded bg-white/80 px-2.5 py-2 text-[0.72rem] text-[color:var(--ink)]">
            {recommendedCommand}
          </code>
        </div>

        {bridge.status === 'connected' ? (
          <div className="mt-4 rounded-lg border border-[color:var(--marker-o)]/50 bg-[color:var(--marker-o)]/12 px-4 py-3.5 font-mono text-[0.72rem]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-[0.12em] text-[color:var(--ink)]">
                Paired with 127.0.0.1:{bridge.port}
              </span>
              <span className="[font-variant-numeric:tabular-nums] text-black/60">
                {bridge.connectedAt ? `since ${bridge.connectedAt}` : 'active'}
              </span>
            </div>

            <p className="mt-2 text-[0.68rem] text-black/70">
              Active route: <strong>{bridge.currentPath}</strong> ({bridge.registeredToolNames.length} WebMCP tools
              ready for Antigravity)
            </p>

            {bridge.lastToolCall ? (
              <p className="mt-1.5 [font-variant-numeric:tabular-nums] text-[0.68rem] text-black/70">
                Last agent call: <strong>{bridge.lastToolCall.toolName}</strong> at {bridge.lastToolCall.timestamp}
              </p>
            ) : (
              <p className="mt-1.5 text-[0.68rem] text-black/60">
                Waiting for Antigravity tool calls (Tic-Tac-Toe &amp; Chess)...
              </p>
            )}

            <div className="feedback-modal__actions mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-end">
              <PaperButton variant="secondary" onClick={onClose} className="w-full sm:w-auto">
                Done
              </PaperButton>
              <PaperButton onClick={handleDisconnect} className="w-full sm:w-auto">
                Disconnect
              </PaperButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConnectSubmit} className="mt-4">
            <div className="grid gap-3 sm:grid-cols-[10.5rem_1fr]">
              <div>
                <label
                  htmlFor={portInputId}
                  className="block font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] text-black/65"
                >
                  2. Loopback port
                </label>
                <input
                  id={portInputId}
                  type="number"
                  min={1024}
                  max={65535}
                  required
                  inputMode="numeric"
                  value={portInput}
                  onChange={(event) => setPortInput(event.target.value)}
                  className="paper-input mt-1.5 w-full"
                />
              </div>

              <div>
                <label
                  htmlFor={tokenInputId}
                  className="block font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] text-black/65"
                >
                  3. Pairing token
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id={tokenInputId}
                    type={showToken ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Paste token from terminal..."
                    value={tokenInput}
                    onChange={(event) => setTokenInput(event.target.value)}
                    className="paper-input w-full"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'Hide pairing token' : 'Show pairing token'}
                    className="paper-choice min-h-11 shrink-0 px-3 text-[0.66rem]"
                  >
                    {showToken ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            </div>

            {bridge.errorMessage ? (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-[color:var(--marker-x)]/45 bg-[color:var(--marker-x)]/12 px-3.5 py-2.5 font-mono text-[0.7rem] leading-relaxed text-[color:var(--ink)]"
              >
                {bridge.errorMessage}
              </div>
            ) : null}

            <div className="feedback-modal__actions mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-end">
              <PaperButton variant="secondary" onClick={onClose} className="w-full sm:w-auto">
                Cancel
              </PaperButton>
              <PaperButton
                type="submit"
                disabled={bridge.status === 'connecting'}
                className="w-full sm:w-auto"
              >
                {bridge.status === 'connecting' ? 'Connecting...' : 'Connect 127.0.0.1'}
              </PaperButton>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
