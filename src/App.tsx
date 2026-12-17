import { AccessPage } from './pages/AccessPage';
import { AdminPage } from './pages/AdminPage';
import { BuyPage } from './pages/BuyPage';

export function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/buy' || path === '/buy.html') return <BuyPage />;
  if (path === '/admin' || path === '/admin.html') return <AdminPage />;
  return <AccessPage />;
}
