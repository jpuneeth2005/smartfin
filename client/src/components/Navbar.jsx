import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Menu, Moon, Shield, Sun, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Logo } from './ui';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  const navLinks = user
    ? [
        { to: '/', label: 'Home' },
        { to: '/dashboard', label: 'Dashboard' },
        { to: '/transactions', label: 'Transactions' },
        { to: '/budgets', label: 'Budgets' },
        { to: '/analytics', label: 'Analytics' },
        ...(user.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
      ]
    : [{ to: '/', label: 'Home' }];

  const handleLogout = async () => {
    setMenu(false);
    setOpen(false);
    await logout();
    nav('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-cyan-400/20 dark:bg-[#050816]/80">
      <div className="bg-gradient-to-r from-cyan-600 via-brand-600 to-violet-600 py-1.5 text-center text-xs font-semibold tracking-wide text-white">
        SMARTFIN COMMAND HUD · REAL-TIME LEDGER · BUDGET ALERTS · PRECISION ANALYTICS
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <button
          type="button"
          className="rounded-xl p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <Link to="/">
          <Logo />
        </Link>

        <nav className="ml-6 hidden items-center gap-1.5 md:flex">
          {navLinks.map((item) => {
            const active =
              item.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className="relative rounded-xl px-3.5 py-2 text-sm font-medium transition"
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-xl border border-cyan-400/40 bg-cyan-500/10 dark:bg-cyan-400/15"
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active
                      ? 'font-semibold text-cyan-700 dark:text-cyan-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          {/* Dark / Light Toggle Pill */}
          <motion.button
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-cyan-400 dark:border-cyan-400/35 dark:bg-slate-900/80 dark:text-cyan-200 dark:hover:border-cyan-400"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
                <span>Dark</span>
              </>
            )}
          </motion.button>

          {user ? (
            <div className="relative">
              <motion.button
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => setMenu(!menu)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm dark:border-cyan-400/30 dark:bg-slate-900/80 dark:text-slate-100"
              >
                <User className="h-4 w-4 text-cyan-500" />
                <span className="hidden sm:inline">{user.name?.split(' ')[0]}</span>
              </motion.button>
              {menu && (
                <div
                  className="glass-card absolute right-0 mt-2 w-48 py-1.5 text-sm"
                  onClick={() => setMenu(false)}
                >
                  {user.role === 'admin' && (
                    <Link
                      className="flex items-center gap-2 px-4 py-2 font-medium text-cyan-600 hover:bg-cyan-500/10 dark:text-cyan-300"
                      to="/admin"
                    >
                      <Shield className="h-4 w-4" /> Admin Console
                    </Link>
                  )}
                  <Link className="block px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/70" to="/dashboard">
                    Dashboard
                  </Link>
                  <Link className="block px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/70" to="/transactions">
                    Transactions
                  </Link>
                  <Link className="block px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/70" to="/budgets">
                    Budgets
                  </Link>
                  <Link className="block px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/70" to="/analytics">
                    Analytics
                  </Link>
                  <button
                    type="button"
                    className="block w-full px-4 py-2 text-left font-semibold text-rose-500 hover:bg-rose-500/10"
                    onClick={handleLogout}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <motion.div whileHover={{ scale: 1.03, y: -1 }} whileTap={{ scale: 0.96 }}>
                <Link to="/login" className="btn-outline !py-1.5">
                  Login
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.03, y: -1 }} whileTap={{ scale: 0.96 }}>
                <Link to="/register" className="btn-primary !py-1.5">
                  Get Started
                </Link>
              </motion.div>
            </div>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200/70 bg-white/95 px-4 py-4 dark:border-cyan-400/20 dark:bg-[#050816]/95 md:hidden">
          <div className="flex flex-col gap-2.5" onClick={() => setOpen(false)}>
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-cyan-500/10 dark:text-slate-200"
              >
                {item.label}
              </NavLink>
            ))}
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl px-3 py-2 text-left text-sm font-semibold text-rose-500"
              >
                Logout
              </button>
            ) : (
              <>
                <NavLink to="/login" className="rounded-xl px-3 py-2 text-sm font-medium">
                  Login
                </NavLink>
                <NavLink to="/register" className="rounded-xl px-3 py-2 text-sm font-medium">
                  Register
                </NavLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
