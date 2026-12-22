import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import { FileText, Plus, Sparkles, Split, Trash2, X } from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  AmberHudButton,
  DangerHudButton,
  PrimaryHudButton,
  SecondaryHudButton,
  ShortcutChip,
} from './ui';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, getISTDateString } from '../utils/format';

const PAYMENT_METHODS = ['UPI', 'Card', 'Bank', 'Cash'];

export default function TransactionModal({ open, onClose, onSaved, initialData = null }) {
  const isEdit = Boolean(initialData?._id);
  const [tab, setTab] = useState('entry'); // 'entry' | 'receipt'
  const [receiptText, setReceiptText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    type: 'expense',
    amount: '',
    category: 'Food',
    description: '',
    merchant: '',
    paymentMethod: 'UPI',
    tagsText: '',
    date: getISTDateString(),
    isSplit: false,
    splits: [{ category: 'Food', amount: '', note: '' }],
  });

  useEffect(() => {
    if (!open) return;
    setTab('entry');
    setReceiptText('');
    if (initialData) {
      setForm({
        type: initialData.type || 'expense',
        amount: String(initialData.amount ?? ''),
        category: initialData.category || 'Food',
        description: initialData.description || '',
        merchant: initialData.merchant || '',
        paymentMethod: initialData.paymentMethod || 'UPI',
        tagsText: Array.isArray(initialData.tags) ? initialData.tags.join(', ') : '',
        date: initialData.date ? getISTDateString(new Date(initialData.date)) : getISTDateString(),
        isSplit: Boolean(initialData.isSplit),
        splits:
          Array.isArray(initialData.splits) && initialData.splits.length
            ? initialData.splits.map((s) => ({
                category: s.category || 'Food',
                amount: String(s.amount ?? ''),
                note: s.note || '',
              }))
            : [{ category: initialData.category || 'Food', amount: '', note: '' }],
      });
    } else {
      setForm({
        type: 'expense',
        amount: '',
        category: 'Food',
        description: '',
        merchant: '',
        paymentMethod: 'UPI',
        tagsText: '',
        date: getISTDateString(),
        isSplit: false,
        splits: [{ category: 'Food', amount: '', note: '' }],
      });
    }
  }, [open, initialData]);

  if (!open) return null;

  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType) => {
    const valid = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: valid.includes(prev.category) ? prev.category : valid[0],
    }));
  };

  const handleAutoTag = async () => {
    if (!form.description.trim()) {
      toast.info('Enter a description first (e.g. "UPI/SWIGGY/BLR")');
      return;
    }
    setAiBusy(true);
    try {
      const res = await client.post('/ai/categorize', {
        description: form.description,
        amount: form.amount ? Number(form.amount) : undefined,
      });
      const d = res.data.data;
      const validCats = d.category === 'Salary' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const nextType = d.category === 'Salary' ? 'income' : 'expense';
      setForm((prev) => ({
        ...prev,
        type: nextType,
        category: validCats.includes(d.category) ? d.category : prev.category,
        merchant: d.merchant || prev.merchant,
        tagsText: Array.isArray(d.tags) ? d.tags.join(', ') : prev.tagsText,
        paymentMethod: prev.description.toLowerCase().includes('upi') ? 'UPI' : prev.paymentMethod,
      }));
      toast.success(`AI tagged as ${d.category} (${Math.round(d.confidence * 100)}% confidence)`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleParseReceipt = async () => {
    if (!receiptText.trim()) {
      toast.error('Paste receipt or SMS text first');
      return;
    }
    setAiBusy(true);
    try {
      const res = await client.post('/ai/parse-receipt', { text: receiptText });
      const d = res.data.data;
      setForm((prev) => ({
        ...prev,
        type: 'expense',
        amount: d.amount ? String(d.amount) : prev.amount,
        category: EXPENSE_CATEGORIES.includes(d.category) ? d.category : 'Other',
        merchant: d.merchant || prev.merchant,
        description: d.merchant ? `${d.merchant} Receipt` : prev.description,
        date: d.date || prev.date,
      }));
      setTab('entry');
      toast.success('Receipt parsed! Review and confirm to save.');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmount = Number(form.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      toast.error('Please enter a valid amount greater than 0');
      return;
    }

    const tags = form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      type: form.type,
      amount: numAmount,
      category: form.category,
      description: form.description.trim(),
      merchant: form.merchant.trim() || undefined,
      paymentMethod: form.paymentMethod,
      tags: tags.length ? tags : undefined,
      date: form.date,
      isSplit: form.isSplit,
      splits: form.isSplit
        ? form.splits
            .filter((s) => Number(s.amount) > 0)
            .map((s) => ({
              category: s.category,
              amount: Number(s.amount),
              note: s.note || '',
            }))
        : undefined,
    };

    setBusy(true);
    try {
      if (isEdit) {
        await client.put(`/transactions/${initialData._id}`, payload);
        toast.success('Transaction updated');
      } else {
        await client.post('/transactions', payload, {
          headers: { 'Idempotency-Key': `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
        });
        toast.success('Transaction added');
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEdit ? 'Edit Transaction' : 'Smart Transaction Entry'}
          </h2>
          <SecondaryHudButton
            size="sm"
            onClick={onClose}
            className="!px-2 !py-1.5"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </SecondaryHudButton>
        </div>

        {!isEdit && (
          <div className="mb-4 flex gap-2">
            <ShortcutChip active={tab === 'entry'} onClick={() => setTab('entry')}>
              <Plus className="h-3 w-3" /> Manual + AI Tag
            </ShortcutChip>
            <ShortcutChip active={tab === 'receipt'} onClick={() => setTab('receipt')}>
              <FileText className="h-3 w-3" /> Paste Receipt / SMS
            </ShortcutChip>
          </div>
        )}

        {tab === 'receipt' ? (
          <div className="space-y-4">
            <div>
              <label className="label">Paste Receipt, Bank SMS, or UPI Note</label>
              <textarea
                rows={5}
                className="input"
                placeholder="Example: SWIGGY INSTAMART&#10;Date: 2026-12-20&#10;Grand Total: ₹845.00"
                value={receiptText}
                onChange={(e) => setReceiptText(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryHudButton onClick={() => setTab('entry')}>Back</SecondaryHudButton>
              <AmberHudButton onClick={handleParseReceipt} loading={aiBusy}>
                <Sparkles className="h-3.5 w-3.5" /> Extract Fields
              </AmberHudButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {['expense', 'income'].map((t) => {
                const active = form.type === t;
                if (active && t === 'income') {
                  return (
                    <PrimaryHudButton
                      key={t}
                      onClick={() => handleTypeChange(t)}
                      className="!from-emerald-500 !via-teal-500 !to-cyan-500"
                    >
                      {t}
                    </PrimaryHudButton>
                  );
                }
                if (active && t === 'expense') {
                  return (
                    <DangerHudButton key={t} onClick={() => handleTypeChange(t)}>
                      {t}
                    </DangerHudButton>
                  );
                }
                return (
                  <SecondaryHudButton key={t} onClick={() => handleTypeChange(t)}>
                    {t}
                  </SecondaryHudButton>
                );
              })}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="label !mb-0" htmlFor="tx-desc">Description</label>
                <AmberHudButton size="sm" onClick={handleAutoTag} loading={aiBusy}>
                  <Sparkles className="h-3 w-3" /> Auto-Tag
                </AmberHudButton>
              </div>
              <input
                id="tx-desc"
                type="text"
                maxLength={200}
                className="input"
                placeholder="e.g. UPI/SWIGGY/BLR or Netflix 649"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="tx-amount">Amount (₹)</label>
                <input
                  id="tx-amount"
                  type="number"
                  min="0.01"
                  max="10000000"
                  step="0.01"
                  required
                  className="input"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="tx-date">Date</label>
                <input
                  id="tx-date"
                  type="date"
                  required
                  className="input"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="tx-category">Category</label>
                <select
                  id="tx-category"
                  className="input"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="tx-method">Payment Method</label>
                <select
                  id="tx-method"
                  className="input"
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="tx-merchant">Merchant</label>
                <input
                  id="tx-merchant"
                  type="text"
                  maxLength={120}
                  className="input"
                  placeholder="Normalized merchant"
                  value={form.merchant}
                  onChange={(e) => setForm({ ...form, merchant: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="tx-tags">Tags (comma separated)</label>
                <input
                  id="tx-tags"
                  type="text"
                  className="input"
                  placeholder="dining, upi"
                  value={form.tagsText}
                  onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                />
              </div>
            </div>

            {/* Split Expense Toggle */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-cyan-400/20 dark:bg-[#070d1f]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-cyan-200">
                  <Split className="h-3.5 w-3.5" /> Split Expense
                </span>
                <ShortcutChip
                  active={form.isSplit}
                  onClick={() => setForm((p) => ({ ...p, isSplit: !p.isSplit }))}
                >
                  {form.isSplit ? 'Split Enabled' : 'Enable Split'}
                </ShortcutChip>
              </div>

              {form.isSplit && (
                <div className="mt-3 space-y-2">
                  {form.splits.map((s, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <select
                        className="input col-span-5 !py-1.5 text-xs"
                        value={s.category}
                        onChange={(e) => {
                          const next = [...form.splits];
                          next[idx].category = e.target.value;
                          setForm({ ...form, splits: next });
                        }}
                      >
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        placeholder="Amt"
                        className="input col-span-4 !py-1.5 text-xs"
                        value={s.amount}
                        onChange={(e) => {
                          const next = [...form.splits];
                          next[idx].amount = e.target.value;
                          setForm({ ...form, splits: next });
                        }}
                      />
                      <DangerHudButton
                        size="sm"
                        className="col-span-3"
                        onClick={() => {
                          const next = form.splits.filter((_, i) => i !== idx);
                          setForm({ ...form, splits: next.length ? next : [{ category: 'Food', amount: '', note: '' }] });
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </DangerHudButton>
                    </div>
                  ))}
                  <SecondaryHudButton
                    size="sm"
                    onClick={() =>
                      setForm({
                        ...form,
                        splits: [...form.splits, { category: 'Other', amount: '', note: '' }],
                      })
                    }
                  >
                    + Add Split Row
                  </SecondaryHudButton>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <SecondaryHudButton onClick={onClose} disabled={busy}>
                Cancel
              </SecondaryHudButton>
              <PrimaryHudButton type="submit" loading={busy}>
                {busy ? 'Saving…' : isEdit ? 'Update' : 'Save Transaction'}
              </PrimaryHudButton>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
