import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { toast } from 'react-toastify';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  PiggyBank,
  Plus,
  ShieldAlert,
  Sparkles,
  Wallet,
} from 'lucide-react';
import client, { errMsg } from '../api/client';
import { useDataMode } from '../context/DataModeContext';
import { useTheme } from '../context/ThemeContext';
import {
  AnimatedNumber,
  ErrorBox,
  PageTransition,
  PrimaryHudButton,
  RibbonBadge,
  SecondaryHudButton,
  ShortcutChip,
  SkeletonBlock,
  SkeletonTable,
  StaggerGrid,
  StaggerItem,
  ThresholdRail,
} from '../components/ui';
import TransactionModal from '../components/TransactionModal';
import { currentMonthKey, formatCompactINR, formatDate, formatINR } from '../utils/format';

export default function Dashboard() {
  const { mode, setMode } = useDataMode();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [dashData, setDashData] = useState(null);
  const [overview, setOverview] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [chartMode, setChartMode] = useState('bars'); // 'bars' | 'area' | 'cumulative'
  const [dismissedAnomalies, setDismissedAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const overviewParams = mode !== 'live' ? { mode } : {};
      const [ovRes, dashRes, budRes, recRes] = await Promise.all([
        client.get('/analytics/overview', { params: overviewParams }),
        client.get('/dashboard'),
        client.get('/budgets', { params: { month: currentMonthKey() } }),
        client.get('/recurring').catch(() => ({ data: { data: { rules: [] } } })),
      ]);
      setOverview(ovRes.data.data);
      setDashData(dashRes.data.data);
      setBudgets(budRes.data.data.budgets || []);
      setRecurring(recRes.data?.data?.rules || []);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onTxCreated = () => load();
    window.addEventListener('smartfin:tx-created', onTxCreated);
    return () => window.removeEventListener('smartfin:tx-created', onTxCreated);
  }, [load]);

  const summary = overview?.summary || {
    totalIncome: dashData?.lifetime?.income || 0,
    totalExpense: dashData?.lifetime?.expense || 0,
    netBalance: dashData?.lifetime?.balance || 0,
    savingsRate: 0,
    burnRate: 0,
    safeToSpendToday: 0,
    projectedMonthEndBalance: 0,
    anomalyCount: 0,
  };

  const monthlySeries = useMemo(() => overview?.monthlySeries || [], [overview]);
  const anomalies = useMemo(
    () => (overview?.anomalies || []).filter((a) => !dismissedAnomalies.includes(String(a._id))),
    [overview, dismissedAnomalies]
  );

  const savingsTarget = Math.max(10000, Math.round((summary.totalIncome || 50000) * 0.25));
  const currentSavings = Math.max(0, summary.netBalance);
  const awayFromTarget = Math.max(0, savingsTarget - currentSavings);

  const chartOption = useMemo(() => {
    const isDark = theme === 'dark';
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridLine = isDark ? 'rgba(34,211,238,0.12)' : 'rgba(148,163,184,0.22)';
    const months = monthlySeries.map((m) => m.month);

    const baseTooltip = {
      trigger: 'axis',
      backgroundColor: isDark ? 'rgba(11,19,43,0.95)' : 'rgba(255,255,255,0.98)',
      borderColor: 'rgba(14,165,233,0.45)',
      textStyle: { color: isDark ? '#f8fafc' : '#0f172a' },
    };

    if (chartMode === 'area') {
      return {
        backgroundColor: 'transparent',
        tooltip: baseTooltip,
        grid: { left: 54, right: 20, top: 32, bottom: 32 },
        xAxis: { type: 'category', data: months, axisLabel: { color: textColor } },
        yAxis: {
          type: 'value',
          axisLabel: { color: textColor, formatter: (v) => formatCompactINR(v) },
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
        },
        series: [
          {
            name: 'Net Cashflow',
            type: 'line',
            smooth: true,
            data: monthlySeries.map((m) => m.net),
            lineStyle: { width: 3, color: '#22d3ee' },
            itemStyle: { color: '#f59e0b' },
            label: { show: true, position: 'top', color: textColor, formatter: (p) => formatCompactINR(p.value) },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(34,211,238,0.45)' },
                  { offset: 1, color: 'rgba(99,102,241,0.03)' },
                ],
              },
            },
          },
        ],
      };
    }

    if (chartMode === 'cumulative') {
      return {
        backgroundColor: 'transparent',
        tooltip: baseTooltip,
        grid: { left: 54, right: 20, top: 32, bottom: 32 },
        xAxis: { type: 'category', data: months, axisLabel: { color: textColor } },
        yAxis: {
          type: 'value',
          axisLabel: { color: textColor, formatter: (v) => formatCompactINR(v) },
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
        },
        series: [
          {
            name: 'Cumulative Savings',
            type: 'line',
            smooth: true,
            data: monthlySeries.map((m) => m.cumulativeSavings),
            lineStyle: { width: 3, color: '#f59e0b' },
            itemStyle: { color: '#10b981' },
            label: { show: true, position: 'top', color: textColor, formatter: (p) => formatCompactINR(p.value) },
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(245,158,11,0.4)' },
                  { offset: 1, color: 'rgba(16,185,129,0.04)' },
                ],
              },
            },
          },
        ],
      };
    }

    return {
      backgroundColor: 'transparent',
      tooltip: baseTooltip,
      legend: { top: 0, textStyle: { color: textColor } },
      grid: { left: 54, right: 20, top: 40, bottom: 32 },
      xAxis: { type: 'category', data: months, axisLabel: { color: textColor } },
      yAxis: {
        type: 'value',
        axisLabel: { color: textColor, formatter: (v) => formatCompactINR(v) },
        splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Income',
          type: 'bar',
          barMaxWidth: 26,
          data: monthlySeries.map((m) => m.income),
          itemStyle: { color: '#10b981', borderRadius: [6, 6, 0, 0] },
          label: { show: true, position: 'top', color: textColor, fontSize: 10, formatter: (p) => formatCompactINR(p.value) },
        },
        {
          name: 'Expense',
          type: 'bar',
          barMaxWidth: 26,
          data: monthlySeries.map((m) => m.expense),
          itemStyle: { color: '#f43f5e', borderRadius: [6, 6, 0, 0] },
          label: { show: true, position: 'top', color: textColor, fontSize: 10, formatter: (p) => formatCompactINR(p.value) },
        },
      ],
    };
  }, [monthlySeries, chartMode, theme]);

  const kpis = [
    {
      label: 'Net Balance',
      val: summary.netBalance,
      icon: Wallet,
      color: 'text-cyan-500 dark:text-cyan-300',
      delta: `${summary.savingsRate}% savings rate`,
    },
    {
      label: 'Total Income',
      val: summary.totalIncome,
      icon: ArrowUpRight,
      color: 'text-emerald-500 dark:text-emerald-400',
      delta: 'Verified credits',
    },
    {
      label: 'Total Expenses',
      val: summary.totalExpense,
      icon: ArrowDownRight,
      color: 'text-rose-500 dark:text-rose-400',
      delta: `Burn: ${formatCompactINR(summary.burnRate)}/day`,
    },
    {
      label: 'Safe-to-Spend Today',
      val: summary.safeToSpendToday,
      icon: Sparkles,
      color: 'text-amber-500 dark:text-amber-300',
      delta: 'Daily guardrail',
    },
    {
      label: 'Month-End Forecast',
      val: summary.projectedMonthEndBalance,
      icon: PiggyBank,
      color: 'text-indigo-500 dark:text-indigo-300',
      delta: `${anomalies.length} anomalies`,
    },
  ];

  return (
    <PageTransition className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <RibbonBadge label="EXECUTIVE COCKPIT" tone="cyan" />
            <ShortcutChip active={mode === 'live'} onClick={() => setMode('live')}>
              Live
            </ShortcutChip>
            <ShortcutChip active={mode === 'demo_salaried'} onClick={() => setMode('demo_salaried')}>
              Demo Salaried
            </ShortcutChip>
            <ShortcutChip active={mode === 'demo_student'} onClick={() => setMode('demo_student')}>
              Demo Student
            </ShortcutChip>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Financial Command Center
          </h1>
        </div>
        <PrimaryHudButton onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Add Transaction
        </PrimaryHudButton>
      </div>

      {error && <ErrorBox msg={error} />}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <SkeletonBlock key={i} className="h-28" />
            ))}
          </div>
          <SkeletonBlock className="h-96" />
          <SkeletonTable rows={5} />
        </div>
      ) : (
        <>
          {/* 5 Animated KPI Cards */}
          <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <StaggerItem key={k.label}>
                  <div className="hud-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {k.label}
                      </span>
                      <Icon className={`h-4 w-4 ${k.color}`} />
                    </div>
                    <div className={`mt-2 text-2xl font-extrabold ${k.color}`}>
                      <AnimatedNumber value={k.val} formatter={formatCompactINR} />
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {k.delta}
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>

          {/* Runway ThresholdRail */}
          <div className="card p-5">
            <ThresholdRail
              value={currentSavings}
              max={savingsTarget}
              tone={awayFromTarget === 0 ? 'emerald' : 'cyan'}
              label={
                awayFromTarget === 0
                  ? 'Monthly Savings Target achieved!'
                  : `${formatINR(awayFromTarget)} away from Monthly Savings Target (${formatINR(savingsTarget)})`
              }
            />
          </div>

          {/* Bulletproof ECharts 6-Month Chart */}
          <div className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Last 6 Months: Cashflow Telemetry
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Zero-filled 6-month series with interactive mode switching
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ShortcutChip active={chartMode === 'bars'} onClick={() => setChartMode('bars')}>
                  Grouped Bars
                </ShortcutChip>
                <ShortcutChip active={chartMode === 'area'} onClick={() => setChartMode('area')}>
                  Net Cashflow Area
                </ShortcutChip>
                <ShortcutChip
                  active={chartMode === 'cumulative'}
                  onClick={() => setChartMode('cumulative')}
                >
                  Cumulative Savings
                </ShortcutChip>
              </div>
            </div>

            {monthlySeries.length === 0 ? (
              <div className="flex h-[360px] items-center justify-center rounded-xl border border-dashed border-cyan-400/30 text-sm text-slate-500">
                No monthly telemetry available yet.
              </div>
            ) : (
              <div className="h-[360px] w-full min-w-0">
                <ReactECharts option={chartOption} style={{ height: '100%', width: '100%' }} notMerge />
              </div>
            )}
          </div>

          {/* Anomaly Radar Strip */}
          {anomalies.length > 0 && (
            <div className="card border-amber-400/40 p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-amber-400" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Anomaly Radar ({anomalies.length} Outliers)
                  </h2>
                </div>
                <RibbonBadge label=">2.5× BASELINE" tone="amber" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {anomalies.slice(0, 4).map((a) => (
                  <div
                    key={a._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/5 p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{a.description}</span>
                        <span className="chip-gold">{a.multiplier}×</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {a.category} · {formatINR(a.amount)} (avg {formatINR(a.baseline)})
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <SecondaryHudButton
                        size="sm"
                        onClick={() => navigate(`/transactions?category=${encodeURIComponent(a.category)}`)}
                      >
                        Inspect
                      </SecondaryHudButton>
                      <SecondaryHudButton
                        size="sm"
                        onClick={() => navigate('/transactions')}
                      >
                        Recategorize
                      </SecondaryHudButton>
                      <SecondaryHudButton
                        size="sm"
                        onClick={() => {
                          setDismissedAnomalies((prev) => [...prev, String(a._id)]);
                          toast.info('Anomaly dismissed for this session');
                        }}
                      >
                        Dismiss
                      </SecondaryHudButton>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pinned Recurring Bills & Recent Activity */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="card p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Pinned Recurring Rules
                  </h2>
                </div>
                <PrimaryHudButton size="sm" onClick={() => setModalOpen(true)}>
                  Quick Log
                </PrimaryHudButton>
              </div>
              {recurring.length === 0 ? (
                <div className="rounded-xl border border-dashed border-cyan-400/25 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  No recurring rules configured yet. Automate rent, salary, or subscriptions via `/api/recurring`.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {recurring.slice(0, 5).map((r) => (
                    <div
                      key={r._id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 dark:border-cyan-400/15 dark:bg-[#070d1f]"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{r.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {r.category} · {r.frequency}
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-cyan-600 dark:text-cyan-300">
                        {formatINR(r.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {budgets.length > 0 && (
                <div className="mt-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <span>Active Budget Guardrails</span>
                    <Link to="/budgets" className="text-cyan-500 hover:underline">
                      Manage
                    </Link>
                  </div>
                  {budgets.slice(0, 3).map((b) => (
                    <ThresholdRail
                      key={b._id}
                      value={b.spent}
                      max={b.limit}
                      tone={b.percentUsed >= 100 ? 'rose' : b.percentUsed >= 80 ? 'amber' : 'emerald'}
                      label={`${b.category}: ${formatCompactINR(b.spent)} / ${formatCompactINR(b.limit)}`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Recent Ledger Activity
                </h2>
                <Link to="/transactions">
                  <SecondaryHudButton size="sm">View All</SecondaryHudButton>
                </Link>
              </div>
              {!(dashData?.recentTransactions || []).length ? (
                <div className="rounded-xl border border-dashed border-cyan-400/25 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No recent transactions yet. Log your first entry or switch to a Demo Scenario.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-cyan-400/15">
                        <th className="th">Date</th>
                        <th className="th">Category</th>
                        <th className="th">Description</th>
                        <th className="th text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-cyan-400/10">
                      {(dashData?.recentTransactions || []).slice(0, 6).map((tx) => (
                        <tr key={tx._id} className="hover:bg-cyan-500/5">
                          <td className="td whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                            {formatDate(tx.date)}
                          </td>
                          <td className="td">
                            <span className="chip-cyan">{tx.category}</span>
                          </td>
                          <td className="td font-medium">{tx.description || tx.merchant || '—'}</td>
                          <td
                            className={`td text-right font-mono font-bold ${
                              tx.type === 'income'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}
                            {formatINR(tx.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={load} />
    </PageTransition>
  );
}
