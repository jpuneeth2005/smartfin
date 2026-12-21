import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import { Protected } from './components/ui';
import Home from './pages/Home';
import { Login, Register } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Budgets from './pages/Budgets';
import Analytics from './pages/Analytics';
import Admin from './pages/Admin';

export default function App() {
  const P = (el) => <Protected>{el}</Protected>;

  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={P(<Dashboard />)} />
        <Route path="/transactions" element={P(<Transactions />)} />
        <Route path="/budgets" element={P(<Budgets />)} />
        <Route path="/analytics" element={P(<Analytics />)} />
        <Route path="/admin" element={<Protected admin>{<Admin />}</Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
