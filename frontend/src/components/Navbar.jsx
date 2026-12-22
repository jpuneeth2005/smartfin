import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Command, Database, Menu, Moon, Shield, Sparkles, Sun, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useDataMode } from '../context/DataModeContext';
import { DangerHudButton, Logo, PrimaryHudButton, SecondaryHudButton, ShortcutChip } from './ui';

export default function Navbar({ onOpenPalette }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { mode, cycleMode } = useDataMode();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  const modeLabel =
    mode === 'demo_salaried'
      ? 'DEMO: SALARIED'
      : mode === 'demo_student'
        ? 'DEMO: STUDENT'
        : user
          ? 'LIVE'
          : 'GUEST';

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
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-cyan-400/20 dark:bg-[#050816]/85">
      <div className="bg-gradient-to-r from-cyan-600 via-sky-600 to-indigo-600 py-1.5 text-center text-[11px] font-bold uppercase tracking-widest text-white">
        SMARTFIN COMMAND HUD · REAL-TIME LEDGER · BUDGET ALERTS · PRECISION ANALYTICS
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <SecondaryHudButton
          size="sm"
          className="!px-2 !py-1.5 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </SecondaryHudButton>

        <Link to="/" className="shrink-0">
          <Logo />
        </Link>

        <nav className="ml-4 hidden items-center gap-1 lg:flex">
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
                    className="absolute inset-0 rounded-xl border border-cyan-400/45 bg-cyan-500/10 shadow-[0_0_16px_rgba(14,165,233,0.18)] dark:bg-cyan-400/15"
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

        <div className="ml-auto flex items-center gap-2">
          <ShortcutChip
            active={mode !== 'live'}
            onClick={cycleMode}
            title="Click to cycle Live / Demo Salaried / Demo Student"
            className="hidden sm:inline-flex"
          >
            {mode !== 'live' ? (
              <Sparkles className="h-3 w-3 text-amber-400" />
            ) : (
              <Database className="h-3 w-3 text-emerald-400" />
            )}
            <span>{modeLabel}</span>
          </ShortcutChip>

          <SecondaryHudButton
            size="sm"
            onClick={onOpenPalette}
            aria-label="Open command palette"
            className="hidden sm:inline-flex"
          >
            <Command className="h-3.5 w-3.5 text-cyan-400" />
            <span>⌘K</span>
          </SecondaryHudButton>

          <SecondaryHudButton
            size="sm"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-600" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </SecondaryHudButton>

          {user ? (
            <div className="relative">
              <SecondaryHudButton
                size="sm"
                onClick={() => setMenu(!menu)}
              >
                <User className="h-3.5 w-3.5 text-cyan-400" />
                <span className="hidden sm:inline">{user.name?.split(' ')[0]}</span>
              </SecondaryHudButton>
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
                  <div className="px-3 pt-1">
                    <DangerHudButton
                      size="sm"
                      className="w-full"
                      onClick={handleLogout}
                    >
                      Logout
                    </DangerHudButton>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <SecondaryHudButton size="sm" onClick={() => nav('/login')}>
                Login
              </SecondaryHudButton>
              <PrimaryHudButton size="sm" onClick={() => nav('/register')}>
                Get Started
              </PrimaryHudButton>
            </div>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200/70 bg-white/95 px-4 py-4 dark:border-cyan-400/20 dark:bg-[#050816]/95 lg:hidden">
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
              <DangerHudButton size="sm" onClick={handleLogout}>
                Logout
              </DangerHudButton>
            ) : (
              <div className="flex gap-2 pt-1">
                <SecondaryHudButton size="sm" className="flex-1" onClick={() => nav('/login')}>
                  Login
                </SecondaryHudButton>
                <PrimaryHudButton size="sm" className="flex-1" onClick={() => nav('/register')}>
                  Register
                </PrimaryHudButton>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
