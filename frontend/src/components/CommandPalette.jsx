import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bot,
  Command,
  FileSpreadsheet,
  Home,
  LayoutDashboard,
  Moon,
  Plus,
  Receipt,
  Search,
  Shield,
  Sparkles,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useDataMode } from '../context/DataModeContext';
import { SecondaryHudButton, ShortcutChip } from './ui';

export default function CommandPalette({ open, onClose }) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { cycleMode } = useDataMode();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const actions = useMemo(() => {
    const base = [
      {
        id: 'nav-home',
        label: 'Go to Home',
        group: 'Navigation',
        shortcut: 'G H',
        icon: Home,
        run: () => navigate('/'),
      },
      ...(user
        ? [
            {
              id: 'nav-dashboard',
              label: 'Go to Dashboard',
              group: 'Navigation',
              shortcut: 'G D',
              icon: LayoutDashboard,
              run: () => navigate('/dashboard'),
            },
            {
              id: 'nav-transactions',
              label: 'Go to Transactions',
              group: 'Navigation',
              shortcut: 'G T',
              icon: Receipt,
              run: () => navigate('/transactions'),
            },
            {
              id: 'nav-budgets',
              label: 'Go to Budgets',
              group: 'Navigation',
              shortcut: 'G B',
              icon: Wallet,
              run: () => navigate('/budgets'),
            },
            {
              id: 'nav-analytics',
              label: 'Go to Analytics',
              group: 'Navigation',
              shortcut: 'G A',
              icon: BarChart3,
              run: () => navigate('/analytics'),
            },
            ...(user.role === 'admin'
              ? [
                  {
                    id: 'nav-admin',
                    label: 'Go to Admin Console',
                    group: 'Navigation',
                    shortcut: 'G M',
                    icon: Shield,
                    run: () => navigate('/admin'),
                  },
                ]
              : []),
          ]
        : []),
      {
        id: 'act-add-tx',
        label: '+ Add Transaction',
        group: 'Actions',
        shortcut: 'N T',
        icon: Plus,
        run: () => {
          if (!user) {
            navigate('/login');
            return;
          }
          window.dispatchEvent(new CustomEvent('smartfin:open-quick-log'));
        },
      },
      {
        id: 'act-import-csv',
        label: 'Import CSV',
        group: 'Actions',
        shortcut: 'I C',
        icon: FileSpreadsheet,
        run: () => navigate(user ? '/transactions?import=1' : '/login'),
      },
      {
        id: 'act-demo-mode',
        label: 'Switch Demo Mode',
        group: 'System',
        shortcut: 'D M',
        icon: Sparkles,
        run: () => cycleMode(),
      },
      {
        id: 'act-theme',
        label: `Toggle Theme (${theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'})`,
        group: 'System',
        shortcut: 'T T',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: 'act-copilot',
        label: 'Ask AI Copilot',
        group: 'Intelligence',
        shortcut: 'A I',
        icon: Bot,
        run: () => window.dispatchEvent(new CustomEvent('smartfin:open-copilot')),
      },
    ];
    return base;
  }, [user, theme, navigate, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/75 px-4 pt-20 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-xl overflow-hidden border border-cyan-400/35 shadow-[0_0_50px_rgba(14,165,233,0.25)]"
          >
            <div className="flex items-center gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-cyan-400/20">
              <Search className="h-4 w-4 text-cyan-500" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or jump to a route..."
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <SecondaryHudButton size="sm" onClick={onClose} className="!px-2 !py-1" aria-label="Close palette">
                <X className="h-3.5 w-3.5" />
              </SecondaryHudButton>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching HUD commands found.
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        item.run();
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition ${
                        active
                          ? 'bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-700 dark:text-cyan-200'
                          : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-500/10 text-cyan-500 dark:text-cyan-300">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="block font-semibold">{item.label}</span>
                          <span className="text-[11px] uppercase tracking-wider text-slate-400">
                            {item.group}
                          </span>
                        </span>
                      </span>
                      <ShortcutChip active={active} className="!py-0.5 !text-[10px]">
                        {item.shortcut}
                      </ShortcutChip>
                    </motion.button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-500 dark:border-cyan-400/20 dark:bg-[#050816]/80 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Command className="h-3 w-3 text-cyan-400" />
                Use ↑↓ to navigate · Enter to execute · Esc to close
              </span>
              <span className="font-mono text-cyan-600 dark:text-cyan-300">HUD-CMD</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
