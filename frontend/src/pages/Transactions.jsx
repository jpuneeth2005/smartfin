import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Papa from 'papaparse';
import { flexRender } from '@tanstack/react-table';
import {
  getCoreRowModel,
  getSortedRowModel,
  useLegacyTable,
} from '@tanstack/react-table/legacy';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  ArrowUpDown,
  Download,
  FileSpreadsheet,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import client, { errMsg } from '../api/client';
import {
  AmberHudButton,
  ConfirmModal,
  DangerHudButton,
  Empty,
  ErrorBox,
  PageTransition,
  Pagination,
  PrimaryHudButton,
  RibbonBadge,
  SecondaryHudButton,
  ShortcutChip,
  SkeletonTable,
} from '../components/ui';
import TransactionModal from '../components/TransactionModal';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatDate,
  formatINR,
  getISTDateString,
} from '../utils/format';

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

  const [sorting, setSorting] = useState([]);
  const [rowSelection, setRowSelection] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // CSV Import Modal state
  const [importOpen, setImportOpen] = useState(() => searchParams.get('import') === '1');
  const [csvRows, setCsvRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [lastBatchIds, setLastBatchIds] = useState([]);

  // Audit History Drawer
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setFilters((f) => ({ ...f, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page: filters.page, limit: 15, sortBy: filters.sortBy, order: filters.order };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.type) params.type = filters.type;
      if (filters.category) params.category = filters.category;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;

      const res = await client.get('/transactions', { params });
      setItems(res.data.data.transactions || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
      setRowSelection({});
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [filters, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await client.delete(`/transactions/${deleteTarget._id}`);
      toast.success('Transaction deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setDeleting(false);
    }
  };

  const selectedIds = useMemo(
    () =>
      Object.keys(rowSelection)
        .filter((k) => rowSelection[k])
        .map((idx) => items[Number(idx)]?._id)
        .filter(Boolean),
    [rowSelection, items]
  );

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    try {
      await Promise.all(selectedIds.map((id) => client.delete(`/transactions/${id}`)));
      toast.success(`Deleted ${selectedIds.length} transactions`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const handleExportCSV = () => {
    const selectedSet = new Set(selectedIds);
    const source = selectedSet.size
      ? items.filter((t) => selectedSet.has(t._id))
      : items;
    const csv = Papa.unparse(
      source.map((t) => ({
        date: getISTDateString(new Date(t.date)),
        type: t.type,
        category: t.category,
        amount: t.amount,
        merchant: t.merchant || '',
        description: t.description || '',
        paymentMethod: t.paymentMethod || '',
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'smartfin-ledger-export.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${source.length} rows`);
  };

  const handleFileParse = (file) => {
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const mapped = (results.data || [])
          .map((row) => {
            const amt = Number(row.amount || row.Amount || 0);
            const rawType = String(row.type || row.Type || 'expense').toLowerCase();
            const type = rawType === 'income' ? 'income' : 'expense';
            const rawCat = row.category || row.Category || (type === 'income' ? 'Salary' : 'Other');
            const category = ALL_CATEGORIES.includes(rawCat) ? rawCat : type === 'income' ? 'Salary' : 'Other';
            return {
              date: String(row.date || row.Date || getISTDateString()).slice(0, 10),
              type,
              category,
              amount: amt,
              description: String(row.description || row.Description || row.merchant || '').slice(0, 200),
              merchant: row.merchant || row.Merchant || undefined,
            };
          })
          .filter((r) => r.amount > 0);
        setCsvRows(mapped);
        toast.info(`Parsed ${mapped.length} valid rows from CSV`);
      },
      error: (err) => toast.error(`CSV parse error: ${err.message}`),
    });
  };

  const handleCommitImport = async () => {
    if (!csvRows.length) return;
    setImporting(true);
    try {
      const res = await client.post('/transactions/import', { transactions: csvRows });
      const { insertedCount, skippedDuplicates, batchIds } = res.data.data;
      setLastBatchIds(batchIds || []);
      setImportOpen(false);
      setCsvRows([]);
      toast.success(`Imported ${insertedCount} rows (${skippedDuplicates} duplicates skipped)`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setImporting(false);
    }
  };

  const handleUndoImport = async () => {
    if (!lastBatchIds.length) return;
    try {
      const res = await client.post('/transactions/import/undo', { batchIds: lastBatchIds });
      toast.success(`Undid import (${res.data.data.deletedCount} rows removed)`);
      setLastBatchIds([]);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const openAuditDrawer = async () => {
    setAuditOpen(true);
    setAuditLoading(true);
    try {
      const res = await client.get('/audit-logs');
      setAuditLogs(res.data.data.logs || []);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setAuditLoading(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: 'select',
        header: ({ table }) => (
          <input
            type="checkbox"
            checked={table.getIsAllRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
            aria-label="Select all rows"
            className="rounded border-cyan-400/40"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            aria-label="Select row"
            className="rounded border-cyan-400/40"
          />
        ),
      },
      {
        accessorKey: 'date',
        header: 'Date',
        cell: (info) => (
          <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
            {formatDate(info.getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: (info) => {
          const v = info.getValue();
          return (
            <RibbonBadge
              label={v}
              tone={v === 'income' ? 'emerald' : 'rose'}
            />
          );
        },
      },
      {
        accessorKey: 'category',
        header: 'Category',
        cell: (info) => <span className="chip-cyan">{info.getValue()}</span>,
      },
      {
        accessorKey: 'description',
        header: 'Merchant & Notes',
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {tx.merchant || tx.description || '—'}
              </div>
              {tx.merchant && tx.description && (
                <div className="text-xs text-slate-500 dark:text-slate-400">{tx.description}</div>
              )}
              {Array.isArray(tx.tags) && tx.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {tx.tags.map((tag) => (
                    <span key={tag} className="rounded bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-600 dark:text-cyan-300">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div
              className={`text-right font-mono font-bold ${
                tx.type === 'income'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {tx.type === 'income' ? '+' : '-'}
              {formatINR(tx.amount)}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div className="flex justify-end gap-1.5">
              <SecondaryHudButton
                size="sm"
                onClick={() => {
                  setEditing(tx);
                  setModalOpen(true);
                }}
                className="!px-2 !py-1.5"
                aria-label="Edit transaction"
              >
                <Pencil className="h-3.5 w-3.5" />
              </SecondaryHudButton>
              <DangerHudButton
                size="sm"
                onClick={() => setDeleteTarget(tx)}
                className="!px-2 !py-1.5"
                aria-label="Delete transaction"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </DangerHudButton>
            </div>
          );
        },
      },
    ],
    []
  );

  const table = useLegacyTable({
    data: items,
    columns,
    state: { sorting, rowSelection },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <PageTransition className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="chip-cyan mb-1.5">LEDGER & CSV ENGINE</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Transactions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {pagination.total} verified ledger entries
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {lastBatchIds.length > 0 && (
            <AmberHudButton size="sm" onClick={handleUndoImport}>
              <RotateCcw className="h-3.5 w-3.5" /> Undo Last Import
            </AmberHudButton>
          )}
          <SecondaryHudButton size="sm" onClick={openAuditDrawer}>
            <History className="h-3.5 w-3.5" /> Audit History
          </SecondaryHudButton>
          <SecondaryHudButton size="sm" onClick={() => setImportOpen(true)}>
            <Upload className="h-3.5 w-3.5" /> Import CSV
          </SecondaryHudButton>
          <SecondaryHudButton size="sm" onClick={handleExportCSV}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </SecondaryHudButton>
          <PrimaryHudButton
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Transaction
          </PrimaryHudButton>
        </div>
      </div>

      {/* Filters */}
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              className="input pl-9"
              placeholder="Search merchant, description, category..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <select
            className="input"
            value={filters.type}
            onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value, page: 1 }))}
          >
            <option value="">All Types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <select
            className="input"
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, page: 1 }))}
          >
            <option value="">All Categories</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="date"
            className="input"
            value={filters.from}
            onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value, page: 1 }))}
          />
          <input
            type="date"
            className="input"
            value={filters.to}
            onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value, page: 1 }))}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <ShortcutChip
              active={!filters.category}
              onClick={() => setFilters((f) => ({ ...f, category: '', page: 1 }))}
            >
              All
            </ShortcutChip>
            {EXPENSE_CATEGORIES.slice(0, 6).map((c) => (
              <ShortcutChip
                key={c}
                active={filters.category === c}
                onClick={() => setFilters((f) => ({ ...f, category: c, page: 1 }))}
              >
                {c}
              </ShortcutChip>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && (
              <>
                <SecondaryHudButton size="sm" onClick={handleExportCSV}>
                  Export Selected ({selectedIds.length})
                </SecondaryHudButton>
                <DangerHudButton size="sm" onClick={handleBulkDelete}>
                  Delete Selected ({selectedIds.length})
                </DangerHudButton>
              </>
            )}
            <SecondaryHudButton
              size="sm"
              onClick={() => {
                setSearchInput('');
                setFilters({ type: '', category: '', from: '', to: '', sortBy: 'date', order: 'desc', page: 1 });
              }}
            >
              Reset
            </SecondaryHudButton>
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={6} />
      ) : error ? (
        <ErrorBox msg={error} />
      ) : items.length === 0 ? (
        <Empty>
          No transactions match your filters. Add a transaction or import a CSV statement.
        </Empty>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id} className="border-b border-slate-200 dark:border-cyan-400/20">
                    {hg.headers.map((header) => (
                      <th
                        key={header.id}
                        className="th cursor-pointer select-none"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <span className="inline-flex items-center gap-1">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getCanSort() && header.id !== 'select' && header.id !== 'actions' && (
                            <ArrowUpDown className="h-3 w-3 opacity-50" />
                          )}
                        </span>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-cyan-400/10">
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-cyan-500/5">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="td">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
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
        onChange={(p) => setFilters((f) => ({ ...f, page: p }))}
      />

      <TransactionModal
        open={modalOpen}
        initialData={editing}
        onClose={() => setModalOpen(false)}
        onSaved={load}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Remove ${formatINR(deleteTarget?.amount)} (${deleteTarget?.category}) from ledger?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />

      {/* CSV Importer Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
          onClick={() => setImportOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-2xl p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-cyan-400" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  CSV Statement Importer
                </h2>
              </div>
              <SecondaryHudButton size="sm" onClick={() => setImportOpen(false)} className="!px-2 !py-1.5">
                <X className="h-4 w-4" />
              </SecondaryHudButton>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileParse(e.dataTransfer.files?.[0]);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-cyan-400/40 bg-cyan-500/5 p-8 text-center transition hover:border-cyan-400"
            >
              <Upload className="h-8 w-8 text-cyan-400" />
              <span className="mt-2 text-sm font-bold text-slate-800 dark:text-white">
                Drag & drop a CSV file here, or click to browse
              </span>
              <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Columns: date, type, category, amount, description, merchant
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileParse(e.target.files?.[0])}
              />
            </label>

            {csvRows.length > 0 && (
              <div className="mt-4 max-h-56 overflow-y-auto rounded-xl border border-cyan-400/20">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-cyan-400/20 bg-slate-100/80 dark:bg-[#050816]">
                      <th className="th">Date</th>
                      <th className="th">Type</th>
                      <th className="th">Category</th>
                      <th className="th">Amount</th>
                      <th className="th">Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvRows.slice(0, 12).map((r, i) => (
                      <tr key={i} className="border-b border-slate-200/50 dark:border-cyan-400/10">
                        <td className="td">{r.date}</td>
                        <td className="td">{r.type}</td>
                        <td className="td">{r.category}</td>
                        <td className="td">{formatINR(r.amount)}</td>
                        <td className="td">{r.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <SecondaryHudButton onClick={() => setImportOpen(false)}>Cancel</SecondaryHudButton>
              <PrimaryHudButton onClick={handleCommitImport} loading={importing} disabled={!csvRows.length}>
                Commit {csvRows.length} Rows
              </PrimaryHudButton>
            </div>
          </motion.div>
        </div>
      )}

      {/* Audit History Drawer */}
      {auditOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm"
          onClick={() => setAuditOpen(false)}
        >
          <motion.div
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card h-full w-full max-w-md overflow-y-auto rounded-none p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Audit History
              </h2>
              <SecondaryHudButton size="sm" onClick={() => setAuditOpen(false)} className="!px-2 !py-1.5">
                <X className="h-4 w-4" />
              </SecondaryHudButton>
            </div>

            {auditLoading ? (
              <SkeletonTable rows={5} />
            ) : auditLogs.length === 0 ? (
              <Empty>No audit logs recorded yet.</Empty>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <div
                    key={log._id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs dark:border-cyan-400/20 dark:bg-[#050816]"
                  >
                    <div className="flex items-center justify-between">
                      <RibbonBadge label={log.action} tone="cyan" />
                      <span className="text-slate-400">{formatDate(log.createdAt)}</span>
                    </div>
                    <div className="mt-2 font-semibold text-slate-800 dark:text-slate-200">
                      {log.entityType || log.targetType}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </PageTransition>
  );
}
