import { Link } from 'react-router-dom';
import { Logo } from './ui';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-slate-900 text-slate-300 dark:border-cyan-400/20 dark:bg-[#030611]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-3 text-sm text-slate-400">
            SmartFin is a precision personal finance command center for tracking cashflow, budgets, and monthly savings.
          </p>
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-white">Command Modules</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/dashboard" className="transition hover:text-cyan-300">Dashboard</Link></li>
            <li><Link to="/transactions" className="transition hover:text-cyan-300">Transactions</Link></li>
            <li><Link to="/budgets" className="transition hover:text-cyan-300">Monthly Budgets</Link></li>
            <li><Link to="/analytics" className="transition hover:text-cyan-300">Analytics</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-white">Account Access</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/login" className="transition hover:text-cyan-300">Sign In</Link></li>
            <li><Link to="/register" className="transition hover:text-cyan-300">Create Account</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 font-semibold text-white">Architecture</h4>
          <p className="text-sm text-slate-400">
            Stateless JWT authentication, encrypted credentials, and strict per-user ledger isolation.
          </p>
        </div>
      </div>
      <div className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} SmartFin. All rights reserved.
      </div>
    </footer>
  );
}
