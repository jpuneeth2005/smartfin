import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Layers,
  PiggyBank,
  Plus,
  ShieldCheck,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageTransition, StaggerGrid, StaggerItem } from '../components/ui';
import { EXPENSE_CATEGORIES } from '../utils/format';

const SNAPSHOT_METRICS = [
  {
    label: 'Net Balance',
    value: '₹1,48,500',
    tag: '+12.4%',
    icon: Wallet,
    tone: 'text-cyan-500 bg-cyan-500/15',
  },
  {
    label: 'Monthly Income',
    value: '₹85,000',
    tag: 'Verified',
    icon: ArrowUpRight,
    tone: 'text-emerald-500 bg-emerald-500/15',
  },
  {
    label: 'Monthly Spend',
    value: '₹34,200',
    tag: '40% cap',
    icon: ArrowDownRight,
    tone: 'text-rose-500 bg-rose-500/15',
  },
  {
    label: 'Savings Rate',
    value: '59.8%',
    tag: 'On Track',
    icon: PiggyBank,
    tone: 'text-amber-500 bg-amber-500/15',
  },
];

const HIGHLIGHTS = [
  {
    title: 'Real-Time Dashboard',
    desc: 'Monitor net balance, monthly savings, and today’s spend in one glass HUD.',
    icon: Activity,
    to: '/dashboard',
    tag: 'OVERVIEW',
  },
  {
    title: 'Transaction Ledger',
    desc: 'Filter by category, date range, and amount with instant CRUD controls.',
    icon: Layers,
    to: '/transactions',
    tag: 'LEDGER',
  },
  {
    title: 'Budget Guardrails',
    desc: 'Set category spending caps with automatic warning and exceeded alerts.',
    icon: Target,
    to: '/budgets',
    tag: 'BUDGETS',
  },
  {
    title: 'Precision Analytics',
    desc: 'Interactive trend curves, category rings, and savings-rate gauges.',
    icon: BarChart3,
    to: '/analytics',
    tag: 'ANALYTICS',
  },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <PageTransition className="relative pb-12">
      {/* Split Cyber-Storefront Hero */}
      <section className="glass-card relative overflow-hidden p-6 sm:p-10 lg:p-12">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="chip-gold">
              <TrendingUp className="h-3.5 w-3.5" /> PERSONAL FINANCE COMMAND CENTER
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Master your money with{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-brand-400 to-amber-300 bg-clip-text text-transparent">
                crystal-clear precision.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-slate-600 dark:text-slate-300">
              Track every rupee, enforce monthly category budgets, and explore interactive financial analytics in a high-speed cyber-HUD workspace.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.96 }}>
                <Link to={user ? '/transactions' : '/register'} className="btn-primary px-6 py-3">
                  LAUNCH LEDGER
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.96 }}>
                <Link to={user ? '/analytics' : '/login'} className="btn-outline px-6 py-3">
                  EXPLORE ANALYTICS
                </Link>
              </motion.div>
            </div>
          </div>

          {/* Featured Glass Snapshot Card */}
          <div className="lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="rounded-2xl border border-cyan-400/30 bg-slate-900/90 p-5 text-white shadow-2xl shadow-cyan-500/10 backdrop-blur-xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Live Portfolio Snapshot
                </span>
                <span className="chip-cyan">INR · IST</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {SNAPSHOT_METRICS.map((m) => {
                  const Icon = m.icon;
                  return (
                    <div
                      key={m.label}
                      className="rounded-xl border border-white/10 bg-white/5 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${m.tone}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-[11px] font-semibold text-cyan-300">{m.tag}</span>
                      </div>
                      <p className="mt-2.5 text-lg font-extrabold">{m.value}</p>
                      <p className="text-[11px] text-slate-400">{m.label}</p>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Category HUD Tiles */}
      <section className="mt-12">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Expense Category HUD
          </h2>
          <span className="chip-cyan">{EXPENSE_CATEGORIES.length} Categories</span>
        </div>
        <StaggerGrid className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {EXPENSE_CATEGORIES.map((cat) => (
            <StaggerItem key={cat}>
              <Link
                to={user ? `/transactions?category=${encodeURIComponent(cat)}` : '/register'}
                className="card block p-4 text-center text-sm font-semibold text-slate-700 hover:text-cyan-600 dark:text-slate-200 dark:hover:text-cyan-300"
              >
                {cat}
              </Link>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* Feature Highlights Grid */}
      <section className="mt-12">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Core Finance Modules
          </h2>
          <Link
            to={user ? '/dashboard' : '/register'}
            className="text-sm font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400"
          >
            Open Command Center →
          </Link>
        </div>
        <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-500">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="chip-gold">{item.tag}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{item.desc}</p>
                </div>
                <Link
                  to={user ? item.to : '/login'}
                  className="mt-4 inline-block text-sm font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400"
                >
                  Launch module →
                </Link>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* Security & Budget Callout Strip */}
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <motion.div whileHover={{ y: -3 }}>
          <Link
            to={user ? '/budgets' : '/register'}
            className="card flex items-start gap-4 border-amber-400/30 bg-amber-500/10 p-6"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-500">
              <Target className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Proactive Budget Alerts
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Get instant warning and exceeded notifications before monthly category limits slip.
              </p>
            </div>
          </Link>
        </motion.div>
        <motion.div whileHover={{ y: -3 }}>
          <Link
            to={user ? '/analytics' : '/register'}
            className="card flex items-start gap-4 border-cyan-400/30 bg-cyan-500/10 p-6"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/20 text-cyan-500">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Zero-Clutter Security
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Stateless JWT authentication with strict per-user isolation across every endpoint.
              </p>
            </div>
          </Link>
        </motion.div>
      </div>

      {/* Floating Bottom-Edge Quick Action Pill (No AI) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="fixed bottom-5 right-5 z-30"
      >
        <Link
          to={user ? '/transactions' : '/register'}
          className="btn-primary rounded-full px-5 py-3 shadow-2xl shadow-cyan-500/30"
        >
          <Plus className="h-4 w-4" />
          <span>{user ? 'Quick Ledger' : 'Create Account'}</span>
        </Link>
      </motion.div>
    </PageTransition>
  );
}
