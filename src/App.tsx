import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ChessPage } from './pages/ChessPage';
import { TicTacToePage } from './pages/TicTacToePage';
import { SlidesPage } from './pages/SlidesPage';

function App() {
  return (
    <BrowserRouter>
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
