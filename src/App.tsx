import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { syncLocalBridgeRoute } from './lib/localWebMcpBridge';
import { ChessPage } from './pages/ChessPage';
import { TicTacToePage } from './pages/TicTacToePage';
import { SlidesPage } from './pages/SlidesPage';

function LocalMcpRouterSync() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    syncLocalBridgeRoute(location.pathname, (targetPath) => {
      navigate(targetPath);
    });

    return () => {
      syncLocalBridgeRoute(location.pathname, null);
    };
  }, [location.pathname, navigate]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <LocalMcpRouterSync />
      <Routes>
        <Route path="/" element={<TicTacToePage />} />
        <Route path="/chess" element={<ChessPage />} />
        <Route path="/slides" element={<SlidesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
