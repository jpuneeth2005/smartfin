import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  AlertTriangle,
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  AmberHudButton,
  AnimatedNumber,
  ConfirmModal,
  DangerHudButton,
  ErrorBox,
  PageTransition,
  PrimaryHudButton,
  RibbonBadge,
  SecondaryHudButton,
  ShortcutChip,
  SkeletonBlock,
  StaggerGrid,
  StaggerItem,
  ThresholdRail,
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
  const [form, setForm] = useState({ category: 'Food', limit: '', alertThreshold: 80 });
  const [busy, setBusy] = useState(false);
  const [tplBusy, setTplBusy] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Reallocate modal
  const [reallocOpen, setReallocOpen] = useState(false);
  const [reallocForm, setReallocForm] = useState({
    fromCategory: 'Entertainment',
    toCategory: 'Food',
    amount: 500,
  });

  // Rollover toggles (UI state persisted per budget id)
  const [rollovers, setRollovers] = useState({});

  // What-If Cut Simulator sliders: { [category]: percentCut }
  const [cuts, setCuts] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await client.get('/budgets', { params: { month } });
      setData(res.data.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const budgets = useMemo(() => data?.budgets || [], [data]);
  const alerts = data?.alerts || [];
  const exceeded = alerts.filter((a) => a.status === 'exceeded');
  const warning = alerts.filter((a) => a.status === 'warning');

  const applyTemplate = async (template) => {
    setTplBusy(template);
    try {
      await client.post('/budgets/template', { month, template, monthlyIncome: 80000 });
      toast.success(`Applied ${template} budget template`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setTplBusy('');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ category: 'Food', limit: '', alertThreshold: 80 });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({ category: b.category, limit: String(b.limit), alertThreshold: b.alertThreshold });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const numLimit = Number(form.limit);
    const numThreshold = Number(form.alertThreshold);
    if (!Number.isFinite(numLimit) || numLimit <= 0) {
      toast.error('Limit must be greater than 0');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await client.put(`/budgets/${editing._id}`, {
          limit: numLimit,
          alertThreshold: numThreshold,
        });
        toast.success('Budget updated');
      } else {
        await client.post('/budgets', {
          month,
          category: form.category,
          limit: numLimit,
          alertThreshold: numThreshold,
        });
        toast.success('Budget created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await client.delete(`/budgets/${deleteTarget._id}`);
      toast.success('Budget deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleReallocate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await client.post('/budgets/reallocate', {
        month,
        fromCategory: reallocForm.fromCategory,
        toCategory: reallocForm.toCategory,
        amount: Number(reallocForm.amount),
      });
      toast.success('Envelope funds reallocated');
      setReallocOpen(false);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  // What-If Cut Simulator math
  const totalBudgeted = budgets.reduce((s, b) => s + (b.limit || 0), 0);
  const monthlySaved = budgets.reduce((s, b) => {
    const pct = cuts[b.category] || 0;
    const base = b.spent > 0 ? b.spent : b.limit;
    return s + (base * pct) / 100;
  }, 0);
  const yearlySaved = monthlySaved * 12;
  const projectedRate =
    totalBudgeted > 0 ? Math.min(95, Math.round(((monthlySaved / totalBudgeted) * 100 + 22) * 10) / 10) : 22;

  return (
    <PageTransition className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip-cyan mb-1.5">ENVELOPE GUARDRAILS</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Budgets & What-If Simulator
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            50/30/20 templates, category reallocation, and live cut simulations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white/85 p-1 shadow-sm backdrop-blur-md dark:border-cyan-400/25 dark:bg-slate-900/80">
            <SecondaryHudButton
              size="sm"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="!px-2 !py-1.5"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </SecondaryHudButton>
            <input
              type="month"
              className="border-0 bg-transparent px-2 text-sm font-semibold text-slate-700 outline-none dark:text-slate-100"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <SecondaryHudButton
              size="sm"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="!px-2 !py-1.5"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </SecondaryHudButton>
          </div>

          {budgets.length >= 2 && (
            <SecondaryHudButton
              size="sm"
              onClick={() => {
                setReallocForm({
                  fromCategory: budgets[0].category,
                  toCategory: budgets[1].category,
                  amount: 500,
                });
                setReallocOpen(true);
              }}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Reallocate Funds
            </SecondaryHudButton>
          )}

          <PrimaryHudButton onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Budget
          </PrimaryHudButton>
        </div>
      </div>

      {/* Alert Banners */}
      {exceeded.length > 0 && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-700 backdrop-blur-xl dark:text-rose-200">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Exceeded Envelopes
          </div>
          <p className="mt-1">
            {exceeded.map((a) => `${a.category} (${a.percentUsed.toFixed(1)}%)`).join(', ')}
          </p>
        </div>
      )}

      {warning.length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 backdrop-blur-xl dark:text-amber-200">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Approaching Limit
          </div>
          <p className="mt-1">
            {warning.map((a) => `${a.category} (${a.percentUsed.toFixed(1)}%)`).join(', ')}
          </p>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-48" />
          ))}
        </div>
      ) : error ? (
        <ErrorBox msg={error} />
      ) : budgets.length === 0 ? (
        <div className="hud-card p-8 text-center">
          <RibbonBadge label="ONBOARDING HUD" tone="amber" icon={Sparkles} />
          <h2 className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white">
            No Budget Envelopes Configured for {month}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500 dark:text-slate-400">
            Deploy an instant guardrail template or create a custom category cap in one click.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <PrimaryHudButton onClick={() => applyTemplate('50/30/20')} loading={tplBusy === '50/30/20'}>
              <Sparkles className="h-4 w-4" /> Apply 50/30/20 Template
            </PrimaryHudButton>
            <SecondaryHudButton
              onClick={() => applyTemplate('copy_last_month')}
              loading={tplBusy === 'copy_last_month'}
            >
              <Copy className="h-4 w-4" /> Copy Last Month
            </SecondaryHudButton>
            <AmberHudButton
              onClick={() => applyTemplate('auto_suggested')}
              loading={tplBusy === 'auto_suggested'}
            >
              <Sliders className="h-4 w-4" /> AI-Suggested Caps
            </AmberHudButton>
            <SecondaryHudButton onClick={openCreate}>
              <Plus className="h-4 w-4" /> + Add Budget
            </SecondaryHudButton>
          </div>
        </div>
      ) : (
        <>
          <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {budgets.map((b) => {
              const tone = b.status === 'exceeded' ? 'rose' : b.status === 'warning' ? 'amber' : 'emerald';
              const ribbonLabel =
                b.status === 'exceeded' ? 'EXCEEDED' : b.status === 'warning' ? 'NEAR CAP' : 'SAFE';
              const isRollover = Boolean(rollovers[b._id] ?? b.rollover);

              return (
                <StaggerItem key={b._id}>
                  <div className="hud-card p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <RibbonBadge label={ribbonLabel} tone={tone} />
                        <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                          {b.category}
                        </h3>
                      </div>
                      <div className="flex gap-1.5">
                        <SecondaryHudButton
                          size="sm"
                          onClick={() => openEdit(b)}
                          className="!px-2 !py-1.5"
                          aria-label="Edit budget"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </SecondaryHudButton>
                        <DangerHudButton
                          size="sm"
                          onClick={() => setDeleteTarget(b)}
                          className="!px-2 !py-1.5"
                          aria-label="Delete budget"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </DangerHudButton>
                      </div>
                    </div>

                    <div className="mt-4 flex justify-between text-sm">
                      <span className="text-slate-500 dark:text-slate-400">
                        Spent:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {formatINR(b.spent)}
                        </strong>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Cap:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {formatINR(b.limit)}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-3">
                      <ThresholdRail
                        value={b.spent}
                        max={b.limit}
                        tone={tone}
                        label={`50% / 80% / 100% Guardrail`}
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {b.remaining >= 0
                          ? `${formatINR(b.remaining)} remaining`
                          : `${formatINR(Math.abs(b.remaining))} over`}
                      </span>
                      <ShortcutChip
                        active={isRollover}
                        onClick={() =>
                          setRollovers((prev) => ({ ...prev, [b._id]: !isRollover }))
                        }
                      >
                        Rollover {isRollover ? 'ON' : 'OFF'}
                      </ShortcutChip>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>

          {/* What-If Cut Simulator */}
          <section className="card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <RibbonBadge label="WHAT-IF SIMULATOR" tone="amber" icon={Sliders} />
                <h2 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
                  Category Cut & Savings Runway Simulator
                </h2>
              </div>
              <SecondaryHudButton size="sm" onClick={() => setCuts({})}>
                Reset Sliders
              </SecondaryHudButton>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                {budgets.slice(0, 6).map((b) => {
                  const pct = cuts[b.category] || 0;
                  return (
                    <div key={b._id} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700 dark:text-slate-200">{b.category}</span>
                        <span className="font-mono text-cyan-600 dark:text-cyan-300">Cut {pct}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="40"
                        step="5"
                        value={pct}
                        onChange={(e) =>
                          setCuts((prev) => ({ ...prev, [b.category]: Number(e.target.value) }))
                        }
                        className="w-full accent-cyan-500"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
                    Monthly ₹ Saved
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    <AnimatedNumber value={monthlySaved} formatter={formatINR} />
                  </div>
                </div>
                <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                    Yearly ₹ Saved
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-cyan-600 dark:text-cyan-300">
                    <AnimatedNumber value={yearlySaved} formatter={formatINR} />
                  </div>
                </div>
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                    Projected Savings Rate
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-300">
                    <AnimatedNumber value={projectedRate} formatter={(v) => `${v.toFixed(1)}%`} />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Create / Edit Budget Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
          onClick={() => setModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {editing ? `Edit ${editing.category} Budget` : 'Create Budget'}
              </h2>
              <SecondaryHudButton
                size="sm"
                onClick={() => setModalOpen(false)}
                className="!px-2 !py-1.5"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </SecondaryHudButton>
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
                      <option key={c} value={c}>{c}</option>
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
                <SecondaryHudButton onClick={() => setModalOpen(false)} disabled={busy}>
                  Cancel
                </SecondaryHudButton>
                <PrimaryHudButton type="submit" loading={busy}>
                  {busy ? 'Saving…' : 'Save Budget'}
                </PrimaryHudButton>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Reallocate Funds Modal */}
      {reallocOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
          onClick={() => setReallocOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Reallocate Envelope Funds
              </h2>
              <SecondaryHudButton
                size="sm"
                onClick={() => setReallocOpen(false)}
                className="!px-2 !py-1.5"
              >
                <X className="h-4 w-4" />
              </SecondaryHudButton>
            </div>
            <form onSubmit={handleReallocate} className="space-y-4">
              <div>
                <label className="label">From Category</label>
                <select
                  className="input"
                  value={reallocForm.fromCategory}
                  onChange={(e) => setReallocForm({ ...reallocForm, fromCategory: e.target.value })}
                >
                  {budgets.map((b) => (
                    <option key={b._id} value={b.category}>{b.category}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">To Category</label>
                <select
                  className="input"
                  value={reallocForm.toCategory}
                  onChange={(e) => setReallocForm({ ...reallocForm, toCategory: e.target.value })}
                >
                  {budgets.map((b) => (
                    <option key={b._id} value={b.category}>{b.category}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  required
                  className="input"
                  value={reallocForm.amount}
                  onChange={(e) => setReallocForm({ ...reallocForm, amount: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <SecondaryHudButton onClick={() => setReallocOpen(false)}>Cancel</SecondaryHudButton>
                <PrimaryHudButton type="submit" loading={busy}>
                  Reallocate
                </PrimaryHudButton>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        message={`Delete the ${deleteTarget?.category} budget for ${month}?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </PageTransition>
  );
}
