import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToolPage } from './pages/ToolPage';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToolPage />
  </StrictMode>,
);
