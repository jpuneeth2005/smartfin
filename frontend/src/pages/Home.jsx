import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useDataMode } from '../context/DataModeContext';
import { useTheme } from '../context/ThemeContext';
import {
  AnimatedNumber,
  PageTransition,
  PrimaryHudButton,
  RibbonBadge,
  SecondaryHudButton,
  ShortcutChip,
  StaggerGrid,
  StaggerItem,
} from '../components/ui';
import { EXPENSE_CATEGORIES, formatCompactINR, formatINR } from '../utils/format';

const FALLBACK_SALARIED = {
  summary: {
    totalIncome: 125000,
    totalExpense: 69000,
    netBalance: 56000,
    burnRate: 2300,
    safeToSpendToday: 3733,
  },
  monthlySeries: [
    { month: '2026-07', income: 125000, expense: 64000, net: 61000 },
    { month: '2026-08', income: 126500, expense: 69300, net: 57200 },
    { month: '2026-09', income: 125000, expense: 66200, net: 58800 },
    { month: '2026-10', income: 126500, expense: 71000, net: 55500 },
    { month: '2026-11', income: 125000, expense: 65800, net: 59200 },
    { month: '2026-12', income: 126500, expense: 69000, net: 57500 },
  ],
  categoryBreakdown: [
    { category: 'Bills', total: 24500, cap: 28000, capPct: 87.5 },
    { category: 'Food', total: 14800, cap: 16000, capPct: 92.5 },
    { category: 'Shopping', total: 11200, cap: 10000, capPct: 112 },
    { category: 'Transport', total: 7400, cap: 9000, capPct: 82.2 },
    { category: 'Healthcare', total: 5800, cap: 8000, capPct: 72.5 },
    { category: 'Entertainment', total: 5300, cap: 6000, capPct: 88.3 },
    { category: 'Education', total: 2400, cap: 4000, capPct: 60 },
    { category: 'Other', total: 1600, cap: 3000, capPct: 53.3 },
  ],
};

const TOUR_STEPS = [
  {
    step: 1,
    title: 'Log & Auto-Categorize',
    desc: 'Capture UPI, Card, or Bank entries with AI merchant normalization, split expenses, and CSV batch deduplication.',
    route: '/transactions',
    cta: 'Open Ledger',
  },
  {
    step: 2,
    title: 'Budget Guardrails',
    desc: 'Deploy 50/30/20 templates, monitor 50%/80%/100% ThresholdRails, reallocate envelopes, and run What-If savings cuts.',
    route: '/budgets',
    cta: 'Open Budgets',
  },
  {
    step: 3,
    title: 'Interactive Telemetry',
    desc: 'Inspect MongoDB $facet cashflow waves, Sankey money flows, $bucket spend tiers, and 365-day spending heatmaps.',
    route: '/analytics',
    cta: 'Open Analytics',
  },
  {
    step: 4,
    title: 'Grounded AI Copilot',
    desc: 'Ask natural-language questions backed by real database aggregates to spot spending leaks and forecast month-end runway.',
    route: '/dashboard',
    cta: 'Launch Cockpit',
  },
];

const AI_SHORTCUTS = [
  { label: 'BIGGEST LEAK', action: 'copilot', prompt: 'Biggest leak this month' },
  { label: 'FORECAST BALANCE', action: 'copilot', prompt: 'Forecast end-of-month balance' },
  { label: '50/30/20 SETUP', action: 'route', to: '/budgets' },
  { label: 'AUDIT DUPLICATES', action: 'copilot', prompt: 'Audit duplicates' },
  { label: 'SAFE-TO-SPEND', action: 'route', to: '/dashboard' },
];

export default function Home() {
  const { user } = useAuth();
  const { mode, setMode } = useDataMode();
  const { theme } = useTheme();
  const [overview, setOverview] = useState(FALLBACK_SALARIED);
  const [tourIdx, setTourIdx] = useState(0);

  useEffect(() => {
    let active = true;
    if (!user) {
      setOverview(FALLBACK_SALARIED);
      return undefined;
    }
    const effectiveMode = mode === 'live' ? 'live' : mode;
    client
      .get('/analytics/overview', { params: effectiveMode !== 'live' ? { mode: effectiveMode } : {} })
      .then((res) => {
        if (!active) return;
        const data = res?.data?.data;
        if (data && (data.summary?.totalIncome > 0 || data.summary?.totalExpense > 0)) {
          setOverview(data);
        } else {
          setOverview(FALLBACK_SALARIED);
        }
      })
      .catch(() => {
        if (active) setOverview(FALLBACK_SALARIED);
      });
    return () => {
      active = false;
    };
  }, [user, mode]);

  const summary = overview.summary || FALLBACK_SALARIED.summary;
  const catMap = Object.fromEntries(
    (overview.categoryBreakdown || []).map((c) => [c.category, c])
  );

  const sparkOption = {
    backgroundColor: 'transparent',
    grid: { left: 6, right: 6, top: 8, bottom: 8 },
    xAxis: {
      type: 'category',
      show: false,
      data: (overview.monthlySeries || []).map((m) => m.month),
    },
    yAxis: { type: 'value', show: false },
    tooltip: {
      trigger: 'axis',
      backgroundColor: theme === 'dark' ? '#0b132b' : '#ffffff',
      borderColor: 'rgba(14,165,233,0.4)',
      textStyle: { color: theme === 'dark' ? '#f8fafc' : '#0f172a', fontSize: 12 },
    },
    series: [
      {
        name: 'Net Cashflow',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        data: (overview.monthlySeries || []).map((m) => m.net),
        lineStyle: { width: 3, color: '#22d3ee' },
        itemStyle: { color: '#f59e0b' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(34,211,238,0.42)' },
              { offset: 1, color: 'rgba(34,211,238,0.02)' },
            ],
          },
        },
      },
    ],
  };

  const currentTour = TOUR_STEPS[tourIdx];

  return (
    <PageTransition className="space-y-8 pb-10">
      {/* Flagship Cyber Hero */}
      <section className="hud-card relative overflow-hidden p-6 sm:p-10">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <RibbonBadge label="EXECUTIVE COMMAND HUD" tone="cyan" icon={Zap} />
              <ShortcutChip active={mode === 'demo_salaried'} onClick={() => setMode('demo_salaried')}>
                Demo: Salaried
              </ShortcutChip>
              <ShortcutChip active={mode === 'demo_student'} onClick={() => setMode('demo_student')}>
                Demo: Student
              </ShortcutChip>
              {user && (
                <ShortcutChip active={mode === 'live'} onClick={() => setMode('live')}>
                  Live Ledger
                </ShortcutChip>
              )}
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Command your cashflow with{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-teal-200 to-amber-200 bg-clip-text text-transparent">
                cyber-grade precision.
              </span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              Real-time MongoDB aggregation pipelines, intelligent budget guardrails, anomaly radar, and grounded AI telemetry in a dual-theme HUD workspace.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={user ? '/dashboard' : '/register'}>
                <PrimaryHudButton>
                  LAUNCH COCKPIT <ArrowRight className="h-4 w-4" />
                </PrimaryHudButton>
              </Link>
              <Link to={user ? '/analytics' : '/login'}>
                <SecondaryHudButton>
                  EXPLORE TELEMETRY
                </SecondaryHudButton>
              </Link>
            </div>
          </div>

          {/* Live Telemetry Snapshot Card */}
          <div className="lg:col-span-5">
            <div className="glass-card relative overflow-hidden p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-300">
                  LIVE TELEMETRY STREAM
                </span>
                <RibbonBadge label={mode === 'live' && user ? 'LIVE' : 'PREVIEW'} tone="emerald" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-cyan-400/20 dark:bg-[#050816]/80">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Net Balance
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    <AnimatedNumber value={summary.netBalance} formatter={formatCompactINR} />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-cyan-400/20 dark:bg-[#050816]/80">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Monthly Income
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-cyan-600 dark:text-cyan-300">
                    <AnimatedNumber value={summary.totalIncome} formatter={formatCompactINR} />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-cyan-400/20 dark:bg-[#050816]/80">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Burn Rate / Day
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-rose-600 dark:text-rose-400">
                    <AnimatedNumber value={summary.burnRate} formatter={formatCompactINR} />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-cyan-400/20 dark:bg-[#050816]/80">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Safe-to-Spend Today
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-amber-600 dark:text-amber-300">
                    <AnimatedNumber value={summary.safeToSpendToday} formatter={formatCompactINR} />
                  </div>
                </div>
              </div>

              <div className="mt-4 h-28 w-full min-w-0 rounded-xl border border-slate-200/70 bg-slate-50/70 p-2 dark:border-cyan-400/15 dark:bg-[#050816]/70">
                <ReactECharts option={sparkOption} style={{ height: '100%', width: '100%' }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Shortcuts Horizontal Bar */}
      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-300">
          <Bot className="h-4 w-4" />
          AI SHORTCUTS
        </div>
        <div className="flex flex-wrap gap-2">
          {AI_SHORTCUTS.map((item) =>
            item.action === 'copilot' ? (
              <ShortcutChip
                key={item.label}
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('smartfin:open-copilot', { detail: { prompt: item.prompt } })
                  )
                }
              >
                <Sparkles className="h-3 w-3 text-amber-400" />
                {item.label}
              </ShortcutChip>
            ) : (
              <Link key={item.label} to={user ? item.to : '/login'}>
                <ShortcutChip>{item.label}</ShortcutChip>
              </Link>
            )
          )}
        </div>
      </section>

      {/* Live Category HUD Matrix */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="chip-cyan mb-1">CATEGORY MATRIX</span>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Live Category Telemetry
            </h2>
          </div>
          <Link to={user ? '/transactions' : '/login'}>
            <SecondaryHudButton size="sm">View Full Ledger</SecondaryHudButton>
          </Link>
        </div>

        <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EXPENSE_CATEGORIES.map((cat) => {
            const info = catMap[cat] || { total: 0, cap: 5000, capPct: 0 };
            const pct = info.capPct ?? (info.cap ? Math.round((info.total / info.cap) * 100) : 0);
            const tone = pct >= 100 ? 'rose' : pct >= 80 ? 'amber' : 'emerald';
            const badge = pct >= 100 ? 'OVER CAP' : pct >= 80 ? 'WARN' : 'ON TRACK';

            return (
              <StaggerItem key={cat}>
                <Link
                  to={user ? `/transactions?category=${encodeURIComponent(cat)}` : '/login'}
                  className="hud-card block p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <RibbonBadge label={badge} tone={tone} />
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-cyan-300">
                      {pct ? `${pct.toFixed(0)}%` : '0%'}
                    </span>
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">{cat}</div>
                  <div className="mt-1 text-xl font-extrabold text-cyan-600 dark:text-cyan-300">
                    {formatINR(info.total)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Cap: {info.cap ? formatINR(info.cap) : 'No cap set'}
                  </div>
                </Link>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* Guided Interactive Tour */}
      <section className="hud-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <RibbonBadge label={`GUIDED TOUR · STEP ${currentTour.step} / ${TOUR_STEPS.length}`} tone="violet" />
            <h3 className="pt-1 text-xl font-extrabold text-slate-900 dark:text-white">
              {currentTour.title}
            </h3>
            <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              {currentTour.desc}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SecondaryHudButton
              size="sm"
              onClick={() => setTourIdx((i) => (i - 1 + TOUR_STEPS.length) % TOUR_STEPS.length)}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> PREV STEP
            </SecondaryHudButton>
            <SecondaryHudButton
              size="sm"
              onClick={() => setTourIdx((i) => (i + 1) % TOUR_STEPS.length)}
            >
              NEXT STEP <ChevronRight className="h-3.5 w-3.5" />
            </SecondaryHudButton>
            <Link to={user ? currentTour.route : '/login'}>
              <PrimaryHudButton size="sm">{currentTour.cta}</PrimaryHudButton>
            </Link>
          </div>
        </div>
      </section>

      {/* Architecture Proof Pillars */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: ShieldCheck,
            title: 'Stateless JWT + HttpOnly Cookies',
            desc: 'Dual cookie & Bearer auth with role-based admin isolation and zero session bloat.',
          },
          {
            icon: Database,
            title: 'MongoDB $facet Pipelines',
            desc: 'Single-pass $facet & $bucket aggregations compute KPIs, Sankey flows, and brackets.',
          },
          {
            icon: Cpu,
            title: 'TTL Analytics Cache (X-Cache)',
            desc: 'Cache-aside telemetry headers with instant per-user invalidation on every mutation.',
          },
          {
            icon: Layers,
            title: 'Immutable Audit Trail',
            desc: 'Structured before/after diffs logged for creates, updates, deletes, imports, and reallocations.',
          },
        ].map((pillar) => {
          const Icon = pillar.icon;
          return (
            <motion.div
              key={pillar.title}
              whileHover={{ y: -4 }}
              className="card p-5"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-500 dark:text-cyan-300">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{pillar.title}</h3>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{pillar.desc}</p>
            </motion.div>
          );
        })}
      </section>
    </PageTransition>
  );
}
