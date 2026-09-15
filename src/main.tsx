import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initChessEngine } from './lib/chessEngine';
import { initWasmEngine } from './lib/wasmEngine';

const rootElement = document.getElementById('root');

async function bootstrap() {
  if (!rootElement) {
    return;
  }

  try {
    await initWasmEngine();
    await initChessEngine();

    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  } catch (error) {
    console.error('Failed to initialize the Rust/WASM engine.', error);
    rootElement.innerHTML = '<main class="bootstrap-error">Failed to load the game engine.</main>';
  }
}

void bootstrap();
