import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import { X } from 'lucide-react';
import client, { errMsg } from '../api/client';
import { TactileButton } from './ui';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, getISTDateString } from '../utils/format';

export default function TransactionModal({ open, onClose, onSaved, initialData = null }) {
  const isEdit = Boolean(initialData?._id);
  const [form, setForm] = useState({
    type: 'expense',
    amount: '',
    category: 'Food',
    description: '',
    date: getISTDateString(),
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialData) {
      setForm({
        type: initialData.type || 'expense',
        amount: String(initialData.amount ?? ''),
        category: initialData.category || 'Food',
        description: initialData.description || '',
        date: initialData.date ? getISTDateString(new Date(initialData.date)) : getISTDateString(),
      });
    } else {
      setForm({
        type: 'expense',
        amount: '',
        category: 'Food',
        description: '',
        date: getISTDateString(),
      });
    }
  }, [open, initialData]);

  if (!open) return null;

  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType) => {
    const validCats = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: validCats.includes(prev.category) ? prev.category : validCats[0],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        type: form.type,
        amount: Number(form.amount),
        category: form.category,
        description: form.description.trim(),
        date: form.date,
      };
      if (isEdit) {
        await client.put(`/transactions/${initialData._id}`, payload);
        toast.success('Transaction updated');
      } else {
        await client.post('/transactions', payload);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-card w-full max-w-md p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEdit ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-cyan-400/20 dark:bg-slate-900/80">
            {['expense', 'income'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  form.type === t
                    ? t === 'income'
                      ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                      : 'bg-rose-600 text-white shadow-md shadow-rose-600/25'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className="input"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                required
                className="input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="label">Category</label>
            <select
              className="input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Description</label>
            <input
              type="text"
              maxLength={200}
              className="input"
              placeholder="e.g. Grocery run or monthly salary"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <TactileButton className="btn-outline" onClick={onClose} disabled={busy}>
              Cancel
            </TactileButton>
            <TactileButton type="submit" className="btn-primary" loading={busy}>
              {busy ? 'Saving…' : isEdit ? 'Update' : 'Save Transaction'}
            </TactileButton>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
