import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Search, Shield } from 'lucide-react';
import client, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  ConfirmModal,
  DangerHudButton,
  ErrorBox,
  PageTransition,
  Pagination,
  PrimaryHudButton,
  SkeletonBlock,
  SkeletonTable,
  StaggerGrid,
  StaggerItem,
} from '../components/ui';
import { formatDate } from '../utils/format';

export default function Admin() {
  const { user: currentUser } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [pendingUser, setPendingUser] = useState(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes] = await Promise.all([
        client.get('/admin/stats'),
        client.get('/admin/users', {
          params: { page, limit: 10, search: debouncedSearch || undefined },
        }),
      ]);
      setStats(statsRes.data?.data || {});
      const uData = usersRes.data?.data || {};
      setUsers(uData.users || []);
      setPagination(uData.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const confirmToggleStatus = async () => {
    if (!pendingUser) return;
    setUpdating(true);
    try {
      const nextStatus = !pendingUser.isActive;
      await client.put(`/admin/users/${pendingUser._id}/status`, {
        isActive: nextStatus,
      });
      toast.success(`User ${nextStatus ? 'activated' : 'deactivated'} successfully`);
      setPendingUser(null);
      loadAdminData();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-400/30">
          <Shield className="h-5 w-5" />
        </span>
        <div>
          <span className="chip-cyan mb-1">ADMIN CONSOLE</span>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            System Governance
          </h1>
        </div>
      </div>

      {error && <ErrorBox msg={error} />}

      {loading && !stats ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonBlock key={i} className="h-24" />
            ))}
          </div>
          <SkeletonTable rows={6} />
        </div>
      ) : (
        <>
          <StaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Users
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {stats?.totalUsers ?? 0}
              </p>
            </StaggerItem>
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Users
              </p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-500">
                {stats?.activeUsers ?? 0}
              </p>
            </StaggerItem>
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                New (Last 7 Days)
              </p>
              <p className="mt-1 text-2xl font-extrabold text-cyan-500">
                {stats?.newUsersLast7Days ?? 0}
              </p>
            </StaggerItem>
            <StaggerItem className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Transactions / Budgets
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {stats?.totalTransactions ?? 0} / {stats?.totalBudgets ?? 0}
              </p>
            </StaggerItem>
          </StaggerGrid>

          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-cyan-400/15">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Users ({pagination.total})
              </h2>
              <div className="relative w-full max-w-xs">
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  className="input pl-10"
                  placeholder="Search name or email…"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <SkeletonTable rows={5} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50/80 dark:bg-slate-900/60">
                    <tr>
                      <th className="th">User</th>
                      <th className="th">Role</th>
                      <th className="th">Status</th>
                      <th className="th">Joined</th>
                      <th className="th text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-cyan-400/10">
                    {users.map((u) => {
                      const isSelf = u._id === currentUser?._id;
                      return (
                        <tr
                          key={u._id}
                          className="transition hover:bg-slate-50/90 dark:hover:bg-cyan-500/5"
                        >
                          <td className="td">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {u.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {u.email}
                            </div>
                          </td>
                          <td className="td">
                            <span className="chip-cyan capitalize">{u.role}</span>
                          </td>
                          <td className="td">
                            <span
                              className={`badge ${
                                u.isActive
                                  ? 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                  : 'border border-rose-400/30 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              {u.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="td text-slate-500 dark:text-slate-400">
                            {formatDate(u.createdAt)}
                          </td>
                          <td className="td text-right">
                            {u.isActive ? (
                              <DangerHudButton
                                size="sm"
                                disabled={isSelf}
                                onClick={() => setPendingUser(u)}
                              >
                                Deactivate
                              </DangerHudButton>
                            ) : (
                              <PrimaryHudButton
                                size="sm"
                                disabled={isSelf}
                                onClick={() => setPendingUser(u)}
                              >
                                Activate
                              </PrimaryHudButton>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <Pagination page={pagination.page} pages={pagination.totalPages} onChange={setPage} />
        </>
      )}

      <ConfirmModal
        open={Boolean(pendingUser)}
        title={pendingUser?.isActive ? 'Deactivate User' : 'Activate User'}
        message={`Are you sure you want to ${
          pendingUser?.isActive ? 'deactivate' : 'activate'
        } ${pendingUser?.name || ''} (${pendingUser?.email || ''})?`}
        confirmLabel={pendingUser?.isActive ? 'Deactivate' : 'Activate'}
        danger={Boolean(pendingUser?.isActive)}
        loading={updating}
        onConfirm={confirmToggleStatus}
        onClose={() => setPendingUser(null)}
      />
    </PageTransition>
  );
}
