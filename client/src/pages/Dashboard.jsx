import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  PiggyBank,
  Plus,
  Wallet,
} from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  ErrorBox,
  PageTransition,
  SkeletonBlock,
  SkeletonTable,
  StaggerGrid,
  StaggerItem,
  TactileButton,
} from '../components/ui';
import TransactionModal from '../components/TransactionModal';
import { currentMonthKey, formatCompactINR, formatDate, formatINR } from '../utils/format';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-cyan-400/30 bg-[#050816]/95 px-3.5 py-2.5 text-xs text-white shadow-2xl backdrop-blur-xl">
      <p className="mb-1.5 font-semibold text-cyan-300">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center justify-between gap-4">
          <span style={{ color: entry.color }}>{entry.name}:</span>
          <span className="font-bold">{formatINR(entry.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, budgetRes] = await Promise.all([
        client.get('/dashboard'),
        client.get('/budgets', { params: { month: currentMonthKey() } }),
      ]);
      setData(dashRes.data?.data || null);
      setAlerts(budgetRes.data?.data?.alerts || []);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = [
    {
      label: 'Net Balance',
      value: formatINR(data?.balance),
      icon: Wallet,
      color: 'text-cyan-400 bg-cyan-500/15 ring-1 ring-cyan-400/30',
    },
    {
      label: 'Total Income',
      value: formatINR(data?.totalIncome),
      icon: ArrowUpRight,
      color: 'text-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/30',
    },
    {
      label: 'Total Expense',
      value: formatINR(data?.totalExpense),
      icon: ArrowDownRight,
      color: 'text-rose-400 bg-rose-500/15 ring-1 ring-rose-400/30',
    },
    {
      label: 'Month Savings',
      value: formatINR(data?.monthSavings),
      icon: PiggyBank,
      color: 'text-violet-400 bg-violet-500/15 ring-1 ring-violet-400/30',
    },
    {
      label: "Today's Expense",
      value: formatINR(data?.todayExpense),
      icon: Calendar,
      color: 'text-amber-400 bg-amber-500/15 ring-1 ring-amber-400/30',
    },
  ];

  const exceededAlerts = alerts.filter((a) => a.status === 'exceeded');
  const warningAlerts = alerts.filter((a) => a.status === 'warning');

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip-cyan mb-1.5">COMMAND DASHBOARD</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Financial Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            This month: {formatINR(data?.monthExpense)} spent · {formatINR(data?.monthSavings)} net savings
          </p>
        </div>
        <TactileButton onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Transaction
        </TactileButton>
      </div>

      {error && <ErrorBox msg={error} />}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <SkeletonBlock key={i} className="h-24" />
            ))}
          </div>
          <SkeletonBlock className="h-[340px]" />
          <SkeletonTable rows={5} />
        </div>
      ) : (
        <>
          {/* Budget Alert Banner */}
          {(exceededAlerts.length > 0 || warningAlerts.length > 0) && (
            <div
              className={`rounded-2xl border p-4 text-sm backdrop-blur-xl ${
                exceededAlerts.length > 0
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200'
                  : 'border-amber-400/40 bg-amber-400/10 text-amber-800 dark:text-amber-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4" />
                  <span>
                    {exceededAlerts.length > 0 ? 'Budget Limit Exceeded' : 'Budget Warning'}
                  </span>
                </div>
                <Link
                  to="/budgets"
                  className="text-xs font-semibold underline hover:opacity-80"
                >
                  Manage Budgets →
                </Link>
              </div>
              <ul className="mt-1.5 list-disc pl-5 text-xs sm:text-sm">
                {[...exceededAlerts, ...warningAlerts].map((a) => (
                  <li key={a.category}>{a.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* KPI Cards */}
          <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {kpis.map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem
                  key={item.label}
                  className="card flex items-center justify-between p-4"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
                      {item.value}
                    </p>
                  </div>
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </StaggerItem>
              );
            })}
          </StaggerGrid>

          {/* Monthly Income vs Expense Chart */}
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Last 6 Months: Income vs Expense
              </h2>
              <Link
                to="/analytics"
                className="text-sm font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400"
              >
                Full analytics →
              </Link>
            </div>
            <div className="h-[340px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.monthlyChart || []}>
                  <defs>
                    <linearGradient id="dashIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#059669" stopOpacity={0.6} />
                    </linearGradient>
                    <linearGradient id="dashExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#e11d48" stopOpacity={0.6} />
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
                    fill="url(#dashIncomeGrad)"
                    radius={[6, 6, 0, 0]}
                    animationDuration={800}
                  />
                  <Bar
                    dataKey="expense"
                    name="Expense"
                    fill="url(#dashExpenseGrad)"
                    radius={[6, 6, 0, 0]}
                    animationDuration={800}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-cyan-400/15">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Recent Transactions
              </h2>
              <Link
                to="/transactions"
                className="text-sm font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400"
              >
                View all →
              </Link>
            </div>
            {data?.recentTransactions?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50/80 dark:bg-slate-900/60">
                    <tr>
                      <th className="th">Date</th>
                      <th className="th">Type</th>
                      <th className="th">Category</th>
                      <th className="th">Description</th>
                      <th className="th text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-cyan-400/10">
                    {data.recentTransactions.map((tx) => (
                      <tr
                        key={tx._id}
                        className="transition hover:bg-slate-50/90 dark:hover:bg-cyan-500/5"
                      >
                        <td className="td text-slate-500 dark:text-slate-400">
                          {formatDate(tx.date)}
                        </td>
                        <td className="td">
                          <span
                            className={`badge capitalize ${
                              tx.type === 'income'
                                ? 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                : 'border border-rose-400/30 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td className="td font-medium">{tx.category}</td>
                        <td className="td text-slate-600 dark:text-slate-300">
                          {tx.description || '—'}
                        </td>
                        <td
                          className={`td text-right font-bold ${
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
            ) : (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No transactions yet. Click “Add Transaction” to record your first entry.
              </div>
            )}
          </div>
        </>
      )}

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadDashboard}
      />
    </PageTransition>
  );
}
