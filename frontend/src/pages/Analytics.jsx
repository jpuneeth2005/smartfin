import { useCallback, useEffect, useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  Activity,
  Download,
  FileText,
  Filter,
  Flame,
  Plus,
  Sparkles,
  X,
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
  StaggerGrid,
  StaggerItem,
} from '../components/ui';
import TransactionModal from '../components/TransactionModal';
import { formatCompactINR, formatDate, formatINR, getISTDateString } from '../utils/format';

const DATE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'last6m', label: 'Last 6 Months' },
  { id: 'thisYear', label: 'This Year' },
  { id: 'custom', label: 'Custom' },
];

const BRACKET_PILLS = [
  { label: '< ₹500', display: 'UNDER ₹500', min: 0, max: 499.99 },
  { label: '₹500–₹2k', display: '₹500–₹2K', min: 500, max: 1999.99 },
  { label: '₹2k–₹10k', display: '₹2K–₹10K', min: 2000, max: 9999.99 },
  { label: '₹10k+', display: '₹10K+', min: 10000, max: Infinity },
];

function computePresetRange(preset) {
  const now = new Date();
  const to = getISTDateString(now);
  if (preset === 'today') return { from: to, to };
  if (preset === 'last7') {
    return { from: getISTDateString(new Date(now.getTime() - 6 * 86400000)), to };
  }
  if (preset === 'thisMonth') {
    return { from: `${to.slice(0, 7)}-01`, to };
  }
  if (preset === 'last6m') {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 5);
    d.setDate(1);
    return { from: getISTDateString(d), to };
  }
  if (preset === 'thisYear') {
    return { from: `${to.slice(0, 4)}-01-01`, to };
  }
  return { from: '', to: '' };
}

export default function Analytics() {
  const {
    mode,
    setMode,
    selectedCategory,
    setSelectedCategory,
    selectedBracket,
    setSelectedBracket,
  } = useDataMode();
  const { theme } = useTheme();

  const [preset, setPreset] = useState('last6m');
  const [range, setRange] = useState(() => computePresetRange('last6m'));
  const [overview, setOverview] = useState(null);
  const [drilldownTx, setDrilldownTx] = useState([]);
  const [cacheHeader, setCacheHeader] = useState('MISS');
  const [latencyMs, setLatencyMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const applyPreset = (id) => {
    setPreset(id);
    if (id !== 'custom') {
      setRange(computePresetRange(id));
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const t0 = performance.now();
    try {
      const params = {};
      if (mode !== 'live') params.mode = mode;
      if (range.from) params.from = range.from;
      if (range.to) params.to = range.to;

      const [ovRes, txRes] = await Promise.all([
        client.get('/analytics/overview', { params }),
        client.get('/transactions', { params: { limit: 50, from: range.from || undefined, to: range.to || undefined } }),
      ]);
      setLatencyMs(Math.round(performance.now() - t0));
      setCacheHeader(ovRes.headers?.['x-cache'] || 'MISS');
      setOverview(ovRes.data.data);
      setDrilldownTx(txRes.data?.data?.transactions || []);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [mode, range.from, range.to]);

  useEffect(() => {
    load();
  }, [load]);

  const isDark = theme === 'dark';
  const textColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(34,211,238,0.12)' : 'rgba(148,163,184,0.22)';

  const categories = useMemo(() => overview?.categoryBreakdown || [], [overview]);
  const brackets = useMemo(() => overview?.spendBrackets || [], [overview]);
  const sankey = useMemo(() => overview?.sankeyData || { nodes: [], links: [] }, [overview]);
  const heatmap = useMemo(() => overview?.dailyHeatmap || [], [overview]);
  const summary = overview?.summary || {
    totalIncome: 0,
    totalExpense: 0,
    netBalance: 0,
    savingsRate: 0,
    burnRate: 0,
  };

  const filteredDrilldown = useMemo(() => {
    let list = drilldownTx;
    if (selectedCategory) {
      list = list.filter((t) => t.category === selectedCategory);
    }
    if (selectedBracket) {
      const b = BRACKET_PILLS.find((p) => p.label === selectedBracket);
      if (b) {
        list = list.filter((t) => t.type === 'expense' && t.amount >= b.min && t.amount <= b.max);
      }
    }
    return list;
  }, [drilldownTx, selectedCategory, selectedBracket]);

  // Chart 1: Clickable Gradient Category Spend Index
  const categoryBarOption = useMemo(() => {
    const names = categories.map((c) => c.category);
    const data = categories.map((c) => {
      const isSelected = selectedCategory === c.category;
      return {
        value: c.total,
        itemStyle: {
          borderRadius: [8, 8, 0, 0],
          color: isSelected
            ? {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: '#fbbf24' },
                  { offset: 1, color: '#22d3ee' },
                ],
              }
            : {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: 'rgba(99,102,241,0.85)' },
                  { offset: 1, color: 'rgba(20,184,166,0.45)' },
                ],
              },
        },
      };
    });

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#0b132b' : '#ffffff',
        borderColor: 'rgba(14,165,233,0.45)',
        textStyle: { color: isDark ? '#f8fafc' : '#0f172a' },
      },
      grid: { left: 50, right: 20, top: 38, bottom: 36 },
      xAxis: { type: 'category', data: names, axisLabel: { color: textColor, fontSize: 11 } },
      yAxis: {
        type: 'value',
        axisLabel: { color: textColor, formatter: (v) => formatCompactINR(v) },
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
      },
      series: [
        {
          name: 'Category Spend',
          type: 'bar',
          barMaxWidth: 38,
          data,
          label: {
            show: true,
            position: 'top',
            color: isDark ? '#e2e8f0' : '#0f172a',
            fontWeight: 'bold',
            fontSize: 11,
            formatter: (p) => formatCompactINR(p.value),
          },
        },
      ],
    };
  }, [categories, selectedCategory, isDark, textColor, gridColor]);

  // Chart 2: Spend-Bracket Multi-Stop Glowing Curve
  const bracketCurveOption = useMemo(() => {
    const labels = brackets.map((b) => b.label);
    const data = brackets.map((b) => ({
      value: b.total,
      symbolSize: selectedBracket === b.label ? 16 : 10,
      itemStyle: {
        color: selectedBracket === b.label ? '#fbbf24' : '#22d3ee',
        borderColor: '#ffffff',
        borderWidth: 2,
      },
    }));

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: isDark ? '#0b132b' : '#ffffff',
        borderColor: 'rgba(14,165,233,0.45)',
        textStyle: { color: isDark ? '#f8fafc' : '#0f172a' },
      },
      grid: { left: 54, right: 24, top: 40, bottom: 36 },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { color: textColor },
        splitLine: { show: true, lineStyle: { color: gridColor, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: textColor, formatter: (v) => formatCompactINR(v) },
        splitLine: { lineStyle: { color: gridColor, type: 'dashed' } },
      },
      series: [
        {
          name: 'Bracket Volume',
          type: 'line',
          smooth: true,
          data,
          lineStyle: {
            width: 3,
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color: '#22d3ee' },
                { offset: 0.5, color: '#6366f1' },
                { offset: 1, color: '#fbbf24' },
              ],
            },
          },
          label: {
            show: true,
            position: 'top',
            color: isDark ? '#f8fafc' : '#0f172a',
            fontSize: 11,
            formatter: (p) => formatCompactINR(p.value),
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(34,211,238,0.42)' },
                { offset: 0.6, color: 'rgba(99,102,241,0.18)' },
                { offset: 1, color: 'rgba(251,191,36,0.03)' },
              ],
            },
          },
        },
      ],
    };
  }, [brackets, selectedBracket, isDark, textColor, gridColor]);

  // Chart 3: Cash-Flow Sankey Diagram
  const sankeyOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: isDark ? '#0b132b' : '#ffffff',
        borderColor: 'rgba(14,165,233,0.45)',
        textStyle: { color: isDark ? '#f8fafc' : '#0f172a' },
      },
      series: [
        {
          type: 'sankey',
          emphasis: { focus: 'adjacency' },
          nodeAlign: 'left',
          data: (sankey.nodes || []).map((n, i) => ({
            ...n,
            itemStyle: {
              color: ['#22d3ee', '#10b981', '#f43f5e', '#6366f1', '#f59e0b', '#14b8a6'][i % 6],
            },
          })),
          links: sankey.links || [],
          label: { color: isDark ? '#e2e8f0' : '#0f172a', fontWeight: 600 },
          lineStyle: { color: 'gradient', curveness: 0.5, opacity: 0.45 },
        },
      ],
    }),
    [sankey, isDark]
  );

  // Chart 4: Daily Spend Intensity Heatmap
  const heatmapOption = useMemo(() => {
    const year = (heatmap[heatmap.length - 1]?.date || getISTDateString()).slice(0, 4);
    const maxVal = Math.max(1000, ...heatmap.map((d) => d.total));
    return {
      backgroundColor: 'transparent',
      tooltip: {
        position: 'top',
        backgroundColor: isDark ? '#0b132b' : '#ffffff',
        borderColor: 'rgba(14,165,233,0.45)',
        textStyle: { color: isDark ? '#f8fafc' : '#0f172a' },
        formatter: (p) => `${p.data[0]}: ${formatINR(p.data[1])}`,
      },
      visualMap: {
        min: 0,
        max: maxVal,
        show: false,
        inRange: {
          color: isDark
            ? ['#0b132b', '#0e7490', '#22d3ee', '#f59e0b']
            : ['#e2e8f0', '#67e8f9', '#0ea5e9', '#f59e0b'],
        },
      },
      calendar: {
        top: 34,
        left: 36,
        right: 16,
        cellSize: ['auto', 16],
        range: year,
        itemStyle: { borderWidth: 2, borderColor: isDark ? '#050816' : '#f8fafc' },
        yearLabel: { show: false },
        dayLabel: { color: textColor },
        monthLabel: { color: textColor },
      },
      series: [
        {
          type: 'heatmap',
          coordinateSystem: 'calendar',
          data: heatmap.map((d) => [d.date, d.total]),
        },
      ],
    };
  }, [heatmap, isDark, textColor]);

  // Chart 5: Radial Savings-Rate Gauge
  const gaugeOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      series: [
        {
          type: 'gauge',
          startAngle: 210,
          endAngle: -30,
          min: 0,
          max: 100,
          progress: {
            show: true,
            width: 16,
            itemStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 1,
                y2: 0,
                colorStops: [
                  { offset: 0, color: '#22d3ee' },
                  { offset: 1, color: '#10b981' },
                ],
              },
            },
          },
          axisLine: { lineStyle: { width: 16, color: [[1, isDark ? '#1e293b' : '#e2e8f0']] } },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          detail: {
            valueAnimation: true,
            formatter: '{value}%',
            color: isDark ? '#f8fafc' : '#0f172a',
            fontSize: 28,
            fontWeight: 800,
            offsetCenter: [0, '5%'],
          },
          data: [{ value: Math.max(0, Math.min(100, Math.round(summary.savingsRate || 0))) }],
        },
      ],
    }),
    [summary.savingsRate, isDark]
  );

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('SmartFin Financial Telemetry Report', 14, 20);
    doc.setFontSize(11);
    doc.text(`Mode: ${mode} | Generated: ${getISTDateString()}`, 14, 30);
    doc.text(`Total Income: ${formatINR(summary.totalIncome)}`, 14, 42);
    doc.text(`Total Expense: ${formatINR(summary.totalExpense)}`, 14, 50);
    doc.text(`Net Balance: ${formatINR(summary.netBalance)}`, 14, 58);
    doc.text(`Savings Rate: ${summary.savingsRate}% | Burn Rate: ${formatINR(summary.burnRate)}/day`, 14, 66);
    doc.text('Top Categories:', 14, 80);
    categories.slice(0, 8).forEach((c, idx) => {
      doc.text(`${idx + 1}. ${c.category}: ${formatINR(c.total)} (${c.pctOfExpense}%)`, 18, 90 + idx * 8);
    });
    doc.save('smartfin-analytics-report.pdf');
    toast.success('PDF report exported');
  };

  const exportCSV = () => {
    const csv = Papa.unparse(categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartfin-category-telemetry.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV telemetry exported');
  };

  const peakDay = useMemo(
    () => heatmap.reduce((best, d) => (d.total > (best?.total || 0) ? d : best), null),
    [heatmap]
  );

  return (
    <PageTransition className="space-y-6 pb-10">
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <RibbonBadge label="CROSS-FILTERED TELEMETRY" tone="cyan" icon={Activity} />
            <span className="chip-gold">
              X-Cache: {cacheHeader} · {latencyMs}ms
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Interactive Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ShortcutChip active={mode === 'live'} onClick={() => setMode('live')}>
            Live
          </ShortcutChip>
          <ShortcutChip active={mode === 'demo_salaried'} onClick={() => setMode('demo_salaried')}>
            Demo Salaried
          </ShortcutChip>
          <ShortcutChip active={mode === 'demo_student'} onClick={() => setMode('demo_student')}>
            Demo Student
          </ShortcutChip>
          <SecondaryHudButton size="sm" onClick={exportCSV}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </SecondaryHudButton>
          <PrimaryHudButton size="sm" onClick={exportPDF}>
            <FileText className="h-3.5 w-3.5" /> Export PDF Report
          </PrimaryHudButton>
        </div>
      </div>

      {/* Date Preset Pills */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap gap-2">
          {DATE_PRESETS.map((p) => {
            const active = preset === p.id;
            return (
              <motion.button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="hud-chip relative cursor-pointer border-cyan-400/25"
              >
                {active && (
                  <motion.span
                    layoutId="analytics-date-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="absolute inset-0 bg-gradient-to-r from-cyan-500 to-indigo-600"
                  />
                )}
                <span className={`relative z-10 ${active ? 'text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                  {p.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              className="input !w-auto !py-1.5 text-xs"
              value={range.from}
              onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              className="input !w-auto !py-1.5 text-xs"
              value={range.to}
              onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
            />
          </div>
        )}
      </div>

      {error && <ErrorBox msg={error} />}

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-96" />
          <SkeletonBlock className="h-96" />
        </div>
      ) : (
        <>
          {/* Hero Charts 1 & 2 */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Chart 1: Clickable Category Spend Index */}
            <div className="card p-5 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Category Spend Index
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click any gradient bar to cross-filter matching ledger rows
                  </p>
                </div>
                {selectedCategory ? (
                  <ShortcutChip active onClick={() => setSelectedCategory('')}>
                    <Filter className="h-3 w-3" /> FILTER: {selectedCategory} <X className="h-3 w-3" />
                  </ShortcutChip>
                ) : (
                  <span className="chip-cyan">CLICK BAR TO SELECT</span>
                )}
              </div>

              {categories.length === 0 ? (
                <div className="flex h-[340px] flex-col items-center justify-center text-sm text-slate-500">
                  <p>No category expenses in this range.</p>
                  <PrimaryHudButton size="sm" className="mt-3" onClick={() => setModalOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> Add Expense
                  </PrimaryHudButton>
                </div>
              ) : (
                <div className="h-[340px] w-full min-w-0">
                  <ReactECharts
                    option={categoryBarOption}
                    style={{ height: '100%', width: '100%' }}
                    onEvents={{
                      click: (params) => {
                        if (params?.name) {
                          setSelectedCategory(selectedCategory === params.name ? '' : params.name);
                        }
                      },
                    }}
                  />
                </div>
              )}
            </div>

            {/* Chart 2: Spend-Bracket & Tier Curve */}
            <div className="card flex flex-col justify-between p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Spend-Bracket Tier Curve
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    MongoDB $bucket distribution by ticket size
                  </p>
                </div>
                {selectedBracket && (
                  <ShortcutChip active onClick={() => setSelectedBracket('')}>
                    {selectedBracket} <X className="h-3 w-3" />
                  </ShortcutChip>
                )}
              </div>

              <div className="h-[300px] w-full min-w-0">
                <ReactECharts option={bracketCurveOption} style={{ height: '100%', width: '100%' }} />
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {BRACKET_PILLS.map((bp) => (
                  <ShortcutChip
                    key={bp.label}
                    active={selectedBracket === bp.label}
                    onClick={() =>
                      setSelectedBracket(selectedBracket === bp.label ? '' : bp.label)
                    }
                  >
                    {bp.display}
                  </ShortcutChip>
                ))}
              </div>
            </div>
          </div>

          {/* Live Matching Transactions Drill-Down Drawer/Panel */}
          {(selectedCategory || selectedBracket) && (
            <div className="hud-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <RibbonBadge label="DRILL-DOWN" tone="amber" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Matching Transactions ({filteredDrilldown.length})
                  </h3>
                </div>
                <SecondaryHudButton
                  size="sm"
                  onClick={() => {
                    setSelectedCategory('');
                    setSelectedBracket('');
                  }}
                >
                  Clear Cross-Filters
                </SecondaryHudButton>
              </div>
              {filteredDrilldown.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No live ledger rows match the current cross-filter. (Demo mode charts preview synthetic telemetry.)
                </p>
              ) : (
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-cyan-400/20">
                        <th className="th">Date</th>
                        <th className="th">Category</th>
                        <th className="th">Description</th>
                        <th className="th text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDrilldown.slice(0, 15).map((t) => (
                        <tr key={t._id} className="border-b border-slate-200/50 dark:border-cyan-400/10">
                          <td className="td text-xs">{formatDate(t.date)}</td>
                          <td className="td"><span className="chip-cyan">{t.category}</span></td>
                          <td className="td">{t.merchant || t.description || '—'}</td>
                          <td className="td text-right font-mono font-bold text-rose-500">
                            {formatINR(t.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Chart 3 (Sankey) + Chart 5 (Radial Gauge + KPIs) */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="card p-5 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Cash-Flow Sankey Diagram
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Income Sources → Needs / Wants / Bills / Investments / Savings
                  </p>
                </div>
                <RibbonBadge label="FLOW" tone="violet" />
              </div>
              <div className="h-[340px] w-full min-w-0">
                <ReactECharts option={sankeyOption} style={{ height: '100%', width: '100%' }} />
              </div>
            </div>

            <div className="card flex flex-col justify-between p-5 lg:col-span-5">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Savings-Rate Gauge
                </h2>
                <RibbonBadge label="TARGET 25%" tone="emerald" icon={Sparkles} />
              </div>
              <div className="h-[230px] w-full min-w-0">
                <ReactECharts option={gaugeOption} style={{ height: '100%', width: '100%' }} />
              </div>
              <StaggerGrid className="grid grid-cols-2 gap-3">
                <StaggerItem>
                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-3">
                    <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Period Expense
                    </div>
                    <div className="mt-1 text-lg font-extrabold text-rose-500">
                      <AnimatedNumber value={summary.totalExpense} formatter={formatCompactINR} />
                    </div>
                  </div>
                </StaggerItem>
                <StaggerItem>
                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-3">
                    <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Daily Burn Rate
                    </div>
                    <div className="mt-1 text-lg font-extrabold text-amber-500">
                      <AnimatedNumber value={summary.burnRate} formatter={formatCompactINR} />
                    </div>
                  </div>
                </StaggerItem>
              </StaggerGrid>
            </div>
          </div>

          {/* Chart 4: Daily Spend Intensity Heatmap */}
          <div className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Daily Spend Intensity Heatmap
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {heatmap.length} active spend days · Peak day:{' '}
                  {peakDay ? `${peakDay.date} (${formatINR(peakDay.total)})` : 'None'}
                </p>
              </div>
              <RibbonBadge label="INTENSITY GRID" tone="amber" icon={Flame} />
            </div>
            <div className="h-[220px] w-full min-w-0">
              <ReactECharts option={heatmapOption} style={{ height: '100%', width: '100%' }} />
            </div>
          </div>
        </>
      )}

      <TransactionModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={load} />
    </PageTransition>
  );
}
