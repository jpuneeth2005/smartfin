import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import ReactECharts from 'echarts-for-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Sector,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { PieChart as PieIcon, Plus } from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  ErrorBox,
  PageTransition,
  SkeletonBlock,
  StaggerGrid,
  StaggerItem,
  TactileButton,
} from '../components/ui';
import TransactionModal from '../components/TransactionModal';
import { useTheme } from '../context/ThemeContext';
import { formatCompactINR, formatINR, getISTDateString } from '../utils/format';

const COLORS = [
  '#22d3ee',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#3b82f6',
  '#ec4899',
  '#14b8a6',
];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-cyan-400/35 bg-[#050816]/95 px-3.5 py-2.5 text-xs text-white shadow-2xl backdrop-blur-xl">
      {label && <p className="mb-1.5 font-semibold text-cyan-300">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center justify-between gap-4">
          <span style={{ color: entry.color || '#cbd5e1' }}>{entry.name}:</span>
          <span className="font-bold">{formatINR(entry.value)}</span>
        </p>
      ))}
    </div>
  );
}

function renderActiveSlice(props) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius - 2}
        outerRadius={outerRadius + 8}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
    </g>
  );
}

function getPresetRange(preset) {
  const now = new Date();
  const today = getISTDateString(now);
  if (preset === 'today') {
    return { from: today, to: today, groupBy: 'day' };
  }
  if (preset === 'last7') {
    const d7 = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { from: getISTDateString(d7), to: today, groupBy: 'day' };
  }
  if (preset === 'thisYear') {
    return { from: `${today.slice(0, 4)}-01-01`, to: today, groupBy: 'month' };
  }
  return { from: `${today.slice(0, 7)}-01`, to: today, groupBy: 'day' };
}

export default function Analytics() {
  const { theme } = useTheme();
  const initial = getPresetRange('thisMonth');
  const [preset, setPreset] = useState('thisMonth');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [groupBy, setGroupBy] = useState(initial.groupBy);

  const [trend, setTrend] = useState(null);
  const [categories, setCategories] = useState(null);
  const [incExp, setIncExp] = useState([]);
  const [savings, setSavings] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rangeParams = { from, to };
      const [tRes, cRes, ieRes, sRes] = await Promise.all([
        client.get('/analytics/trend', { params: { ...rangeParams, groupBy, type: 'expense' } }),
        client.get('/analytics/categories', { params: rangeParams }),
        client.get('/analytics/income-vs-expense', { params: { ...rangeParams, groupBy } }),
        client.get('/analytics/savings', { params: { ...rangeParams, months: 12 } }),
      ]);
      setTrend(tRes.data?.data || null);
      setCategories(cRes.data?.data || null);
      setIncExp(ieRes.data?.data || []);
      setSavings(sRes.data?.data || []);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [from, to, groupBy]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const applyPreset = (nextPreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'custom') return;
    const r = getPresetRange(nextPreset);
    setFrom(r.from);
    setTo(r.to);
    setGroupBy(r.groupBy);
  };

  const avgExpense = Number(trend?.summary?.average || 0);
  const categoryList = categories?.categories || [];
  const categoryTotal = Number(categories?.total || 0);

  // Average savings rate across returned savings periods
  const latestSavings = savings.length ? savings[savings.length - 1] : null;
  const savingsRate = Number(latestSavings?.savingsRate || 0);
  const clampedRate = Math.max(0, Math.min(100, savingsRate));

  const gaugeOption = {
    series: [
      {
        type: 'gauge',
        startAngle: 210,
        endAngle: -30,
        min: 0,
        max: 100,
        progress: {
          show: true,
          width: 14,
          roundCap: true,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: '#22d3ee' },
                { offset: 0.6, color: '#6366f1' },
                { offset: 1, color: '#fbbf24' },
              ],
            },
          },
        },
        pointer: { show: false },
        axisLine: {
          roundCap: true,
          lineStyle: {
            width: 14,
            color: [[1, theme === 'dark' ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.28)']],
          },
        },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        title: {
          offsetCenter: [0, '28%'],
          fontSize: 12,
          color: theme === 'dark' ? '#94a3b8' : '#64748b',
        },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '-6%'],
          fontSize: 28,
          fontWeight: 800,
          formatter: '{value}%',
          color: theme === 'dark' ? '#f8fafc' : '#0f172a',
        },
        data: [{ value: Number(clampedRate.toFixed(1)), name: 'Latest Savings Rate' }],
      },
    ],
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip-gold mb-1.5">ANALYTICS SHOWCASE</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Financial Telemetry
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analyze spending trends, category distribution, and savings velocity.
          </p>
        </div>

        {/* Animated layoutId Date Preset Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/80 p-1.5 backdrop-blur-md dark:border-cyan-400/20 dark:bg-slate-900/80">
          {[
            { id: 'today', label: 'Today' },
            { id: 'last7', label: 'Last 7 Days' },
            { id: 'thisMonth', label: 'This Month' },
            { id: 'thisYear', label: 'This Year' },
            { id: 'custom', label: 'Custom' },
          ].map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="relative rounded-xl px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm"
              >
                {active && (
                  <motion.span
                    layoutId="analytics-preset-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 shadow-md shadow-cyan-500/25"
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date Range & Group-By Controls */}
      <div className="card flex flex-wrap items-end justify-between gap-4 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="label">From</label>
            <input
              type="date"
              className="input"
              value={from}
              onChange={(e) => {
                setPreset('custom');
                setFrom(e.target.value);
              }}
            />
          </div>
          <div>
            <label className="label">To</label>
            <input
              type="date"
              className="input"
              value={to}
              onChange={(e) => {
                setPreset('custom');
                setTo(e.target.value);
              }}
            />
          </div>
        </div>

        <div>
          <label className="label">Group By</label>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-cyan-400/20 dark:bg-slate-900/80">
            {[
              { id: 'day', label: 'Day' },
              { id: 'week', label: 'Week' },
              { id: 'month', label: 'Month' },
              { id: 'year', label: 'Year' },
            ].map((g) => {
              const active = groupBy === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupBy(g.id)}
                  className="relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition"
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-groupby-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 shadow-sm"
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {g.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="h-24" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBlock key={i} className="h-[390px]" />
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorBox msg={error} />
      ) : (
        <>
          {/* Summary Strip */}
          <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Period Expense
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatINR(trend?.summary?.total)}
              </p>
            </StaggerItem>
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Average per Period
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatINR(avgExpense)}
              </p>
            </StaggerItem>
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Top Category
              </p>
              <p className="mt-1 text-2xl font-extrabold text-cyan-600 dark:text-cyan-400">
                {categoryList[0]?.category || '—'}
              </p>
            </StaggerItem>
          </StaggerGrid>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 1. Expense Trend Area Chart */}
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Expense Trend
                </h2>
                <span className="chip-cyan uppercase">{groupBy}</span>
              </div>
              <div className="h-[340px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend?.points || []}>
                    <defs>
                      <linearGradient id="expenseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.55} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                    <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                    <Tooltip content={<ChartTooltip />} />
                    {avgExpense > 0 && (
                      <ReferenceLine
                        y={avgExpense}
                        stroke="#fbbf24"
                        strokeDasharray="5 5"
                        label={{
                          value: `Avg ${formatCompactINR(avgExpense)}`,
                          position: 'insideTopRight',
                          fill: '#fbbf24',
                          fontSize: 11,
                        }}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="Expense"
                      stroke="#22d3ee"
                      fill="url(#expenseAreaGrad)"
                      strokeWidth={3}
                      animationDuration={900}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Expense by Category Donut */}
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Expense by Category
                </h2>
                <span className="chip-gold">
                  {categoryList.length} Active
                </span>
              </div>

              {categoryTotal === 0 || categoryList.length === 0 ? (
                <div className="flex h-[340px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-cyan-400/25 bg-slate-50/60 p-6 text-center dark:bg-slate-900/40">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-400">
                    <PieIcon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                    No category expenses in this range
                  </h3>
                  <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                    Add an expense transaction to unlock the interactive category breakdown ring.
                  </p>
                  <TactileButton
                    onClick={() => setModalOpen(true)}
                    className="btn-primary mt-4 !py-2"
                  >
                    <Plus className="h-4 w-4" /> Add Transaction
                  </TactileButton>
                </div>
              ) : (
                <div className="relative h-[340px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        activeIndex={activeIndex}
                        activeShape={renderActiveSlice}
                        onMouseEnter={(_, idx) => setActiveIndex(idx)}
                        data={categoryList}
                        dataKey="total"
                        nameKey="category"
                        cx="50%"
                        cy="46%"
                        innerRadius={68}
                        outerRadius={105}
                        paddingAngle={4}
                        animationDuration={800}
                      >
                        {categoryList.map((entry, idx) => (
                          <Cell key={entry.category} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Center Total Readout */}
                  <div className="pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Total
                    </p>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatCompactINR(categoryTotal)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Income vs Expense Rounded Bar Chart */}
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Income vs Expense
                </h2>
                <span className="chip-cyan">Cashflow</span>
              </div>
              <div className="h-[340px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={incExp}>
                    <defs>
                      <linearGradient id="anaIncGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#047857" stopOpacity={0.65} />
                      </linearGradient>
                      <linearGradient id="anaExpGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#be123c" stopOpacity={0.65} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                    <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend />
                    <Bar
                      dataKey="income"
                      name="Income"
                      fill="url(#anaIncGrad)"
                      radius={[6, 6, 0, 0]}
                      animationDuration={800}
                    />
                    <Bar
                      dataKey="expense"
                      name="Expense"
                      fill="url(#anaExpGrad)"
                      radius={[6, 6, 0, 0]}
                      animationDuration={800}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Monthly Savings + ECharts Savings-Rate Gauge */}
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Monthly Savings &amp; Rate
                </h2>
                <span className="chip-gold">
                  {latestSavings ? `${savingsRate.toFixed(1)}% Rate` : 'Savings'}
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-12">
                <div className="h-[340px] w-full min-w-0 md:col-span-7">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={savings}>
                      <defs>
                        <linearGradient id="savingsBarGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.85} />
                          <stop offset="100%" stopColor="#6366f1" stopOpacity={0.35} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis tickFormatter={formatCompactINR} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip content={<ChartTooltip />} />
                      <ReferenceLine y={0} stroke="rgba(148,163,184,0.4)" />
                      <Bar
                        dataKey="savings"
                        name="Net Savings"
                        fill="url(#savingsBarGrad)"
                        radius={[6, 6, 0, 0]}
                        animationDuration={800}
                      />
                      <Line
                        type="monotone"
                        dataKey="savings"
                        name="Trajectory"
                        stroke="#fbbf24"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#fbbf24' }}
                        animationDuration={900}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex h-[340px] w-full min-w-0 items-center justify-center md:col-span-5">
                  <ReactECharts
                    option={gaugeOption}
                    style={{ height: '300px', width: '100%' }}
                    opts={{ renderer: 'svg' }}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadAnalytics}
      />
    </PageTransition>
  );
}
