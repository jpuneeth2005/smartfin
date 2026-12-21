import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  ConfirmModal,
  Empty,
  ErrorBox,
  PageTransition,
  SkeletonBlock,
  StaggerGrid,
  StaggerItem,
  TactileButton,
} from '../components/ui';
import { BUDGET_CATEGORIES, currentMonthKey, formatINR } from '../utils/format';

function shiftMonth(monthStr, offset) {
  const [y0, m0] = monthStr.split('-').map((n) => parseInt(n, 10));
  let y = y0;
  let m = m0 + offset;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export default function Budgets() {
  const [month, setMonth] = useState(currentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ category: 'Food', limit: '', alertThreshold: '80' });
  const [busy, setBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await client.get('/budgets', { params: { month } });
      setData(res.data?.data || null);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const openCreate = () => {
    setEditing(null);
    setForm({ category: 'Food', limit: '', alertThreshold: '80' });
    setModalOpen(true);
  };

  const openEdit = (budget) => {
    setEditing(budget);
    setForm({
      category: budget.category,
      limit: String(budget.limit),
      alertThreshold: String(budget.alertThreshold ?? 80),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await client.put(`/budgets/${editing._id}`, {
          limit: Number(form.limit),
          alertThreshold: Number(form.alertThreshold),
        });
        toast.success('Budget updated');
      } else {
        await client.post('/budgets', {
          month,
          category: form.category,
          limit: Number(form.limit),
          alertThreshold: Number(form.alertThreshold),
        });
        toast.success('Budget created');
      }
      setModalOpen(false);
      loadBudgets();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await client.delete(`/budgets/${deleteTarget._id}`);
      toast.success('Budget deleted');
      setDeleteTarget(null);
      loadBudgets();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleting(false);
    }
  };

  const alerts = data?.alerts || [];
  const exceeded = alerts.filter((a) => a.status === 'exceeded');
  const warnings = alerts.filter((a) => a.status === 'warning');
  const budgets = data?.budgets || [];

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip-gold mb-1.5">SPENDING GUARDRAILS</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Monthly Budgets
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track category limits and get early alerts before overspending.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white/85 p-1 shadow-sm backdrop-blur-md dark:border-cyan-400/25 dark:bg-slate-900/80">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="month"
              className="border-0 bg-transparent px-2 text-sm font-semibold text-slate-700 outline-none dark:text-slate-100"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <TactileButton onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Budget
          </TactileButton>
        </div>
      </div>

      {/* Alert Banners */}
      {exceeded.length > 0 && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-700 backdrop-blur-xl dark:text-rose-200">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Exceeded Budgets
          </div>
          <ul className="mt-1 list-disc pl-5">
            {exceeded.map((a) => (
              <li key={a.category}>{a.message}</li>
            ))}
          </ul>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-800 backdrop-blur-xl dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Approaching Limit
          </div>
          <ul className="mt-1 list-disc pl-5">
            {warnings.map((a) => (
              <li key={a.category}>{a.message}</li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-44" />
          ))}
        </div>
      ) : error ? (
        <ErrorBox msg={error} />
      ) : budgets.length === 0 ? (
        <Empty>No budgets set for {month}. Click “Add Budget” to create one.</Empty>
      ) : (
        <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {budgets.map((b) => {
            const pct = Math.min(100, b.percentUsed || 0);
            const barColor =
              b.status === 'exceeded'
                ? 'bg-gradient-to-r from-rose-500 to-red-600'
                : b.status === 'warning'
                ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                : 'bg-gradient-to-r from-cyan-400 to-emerald-500';
            const badgeStyle =
              b.status === 'exceeded'
                ? 'border border-rose-400/30 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                : b.status === 'warning'
                ? 'border border-amber-400/30 bg-amber-400/15 text-amber-700 dark:text-amber-300'
                : 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';

            return (
              <StaggerItem key={b._id} className="card p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {b.category}
                    </h3>
                    <span className={`badge mt-1 capitalize ${badgeStyle}`}>{b.status}</span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-cyan-500/15 hover:text-cyan-400"
                      aria-label="Edit budget"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                      aria-label="Delete budget"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">
                    Spent: {formatINR(b.spent)}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Limit: {formatINR(b.limit)}
                  </span>
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className={`h-full rounded-full ${barColor}`}
                  />
                </div>

                <div className="mt-2.5 flex justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>{b.percentUsed}% used</span>
                  <span>
                    {b.remaining >= 0
                      ? `${formatINR(b.remaining)} left`
                      : `${formatINR(Math.abs(b.remaining))} over`}
                  </span>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="glass-card w-full max-w-md p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.category} Budget` : 'Create Budget'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              {!editing && (
                <div>
                  <label className="label">Category</label>
                  <select
                    className="input"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {BUDGET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="label">Monthly Limit (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  className="input"
                  value={form.limit}
                  onChange={(e) => setForm({ ...form, limit: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Alert Threshold (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  required
                  className="input"
                  value={form.alertThreshold}
                  onChange={(e) => setForm({ ...form, alertThreshold: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <TactileButton
                  className="btn-outline"
                  onClick={() => setModalOpen(false)}
                  disabled={busy}
                >
                  Cancel
                </TactileButton>
                <TactileButton type="submit" className="btn-primary" loading={busy}>
                  {busy ? 'Saving…' : 'Save Budget'}
                </TactileButton>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        message={`Are you sure you want to delete the ${deleteTarget?.category || ''} budget for ${month}?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </PageTransition>
  );
}
