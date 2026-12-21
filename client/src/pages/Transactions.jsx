import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  ConfirmModal,
  Empty,
  ErrorBox,
  PageTransition,
  Pagination,
  SkeletonTable,
  TactileButton,
} from '../components/ui';
import TransactionModal from '../components/TransactionModal';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, formatDate, formatINR } from '../utils/format';

const ALL_CATEGORIES = [...new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])];

export default function Transactions() {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [filters, setFilters] = useState({
    type: '',
    category: searchParams.get('category') || '',
    from: '',
    to: '',
    sortBy: 'date',
    order: 'desc',
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setFilters((prev) => ({ ...prev, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page: filters.page,
        limit: 10,
        sortBy: filters.sortBy,
        order: filters.order,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.type) params.type = filters.type;
      if (filters.category) params.category = filters.category;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;

      const res = await client.get('/transactions', { params });
      const data = res.data?.data || {};
      setItems(data.transactions || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await client.delete(`/transactions/${deleteTarget._id}`);
      toast.success('Transaction deleted');
      setDeleteTarget(null);
      loadTransactions();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters({
      type: '',
      category: '',
      from: '',
      to: '',
      sortBy: 'date',
      order: 'desc',
      page: 1,
    });
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip-cyan mb-1.5">TRANSACTION LEDGER</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Transactions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {pagination.total} record{pagination.total === 1 ? '' : 's'} found
          </p>
        </div>
        <TactileButton
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Add Transaction
        </TactileButton>
      </div>

      {/* Filter Bar */}
      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search description or category…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select
          className="input"
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
        >
          <option value="">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
        <select
          className="input"
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
        >
          <option value="">All Categories</option>
          {ALL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="input"
          value={filters.from}
          onChange={(e) => setFilters({ ...filters, from: e.target.value, page: 1 })}
          aria-label="From date"
        />
        <input
          type="date"
          className="input"
          value={filters.to}
          onChange={(e) => setFilters({ ...filters, to: e.target.value, page: 1 })}
          aria-label="To date"
        />
        <div className="flex flex-wrap items-center gap-2 lg:col-span-6">
          <select
            className="input max-w-[180px]"
            value={`${filters.sortBy}:${filters.order}`}
            onChange={(e) => {
              const [sortBy, order] = e.target.value.split(':');
              setFilters({ ...filters, sortBy, order, page: 1 });
            }}
          >
            <option value="date:desc">Newest first</option>
            <option value="date:asc">Oldest first</option>
            <option value="amount:desc">Highest amount</option>
            <option value="amount:asc">Lowest amount</option>
          </select>
          <TactileButton onClick={resetFilters} className="btn-outline">
            Reset
          </TactileButton>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorBox msg={error} />
      ) : items.length === 0 ? (
        <Empty>No transactions match your filters.</Empty>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50/80 dark:bg-slate-900/60">
                <tr>
                  <th className="th">Date</th>
                  <th className="th">Type</th>
                  <th className="th">Category</th>
                  <th className="th">Description</th>
                  <th className="th text-right">Amount</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-cyan-400/10">
                {items.map((tx) => (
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
                    <td className="td text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(tx);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-2 text-slate-500 transition hover:bg-cyan-500/15 hover:text-cyan-400"
                          aria-label="Edit transaction"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        page={pagination.page}
        pages={pagination.totalPages}
        onChange={(p) => setFilters({ ...filters, page: p })}
      />

      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        initialData={editing}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Are you sure you want to delete this ${deleteTarget?.type || ''} transaction of ${formatINR(deleteTarget?.amount)}?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </PageTransition>
  );
}
