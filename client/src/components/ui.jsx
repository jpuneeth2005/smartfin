import { Navigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Spinner = ({ className = 'py-20' }) => (
  <div className={`flex justify-center ${className}`}>
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-500/20 border-t-cyan-400" />
  </div>
);

export const BtnSpinner = () => (
  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
);

export const TactileButton = ({
  children,
  className = 'btn-primary',
  loading = false,
  disabled = false,
  type = 'button',
  ...props
}) => (
  <motion.button
    whileHover={disabled || loading ? undefined : { scale: 1.03, y: -2 }}
    whileTap={disabled || loading ? undefined : { scale: 0.96 }}
    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
    type={type}
    disabled={disabled || loading}
    className={className}
    {...props}
  >
    {loading && <BtnSpinner />}
    {children}
  </motion.button>
);

export const PageTransition = ({ children, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3, ease: 'easeOut' }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerGrid = ({ children, className = '' }) => (
  <motion.div
    initial="hidden"
    animate="show"
    variants={{
      hidden: {},
      show: { transition: { staggerChildren: 0.06 } },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem = ({ children, className = '', hoverLift = true }) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 16 },
      show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' } },
    }}
    whileHover={hoverLift ? { y: -4 } : undefined}
    className={className}
  >
    {children}
  </motion.div>
);

export const SkeletonBlock = ({ className = 'h-24 w-full' }) => (
  <div
    className={`animate-pulse rounded-2xl border border-slate-200/70 bg-slate-200/70 dark:border-cyan-400/10 dark:bg-slate-800/60 ${className}`}
  />
);

export const SkeletonTable = ({ rows = 5 }) => (
  <div className="card space-y-3 p-5">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center justify-between gap-4">
        <div className="h-4 w-24 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800" />
        <div className="h-4 w-32 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800" />
        <div className="h-4 flex-1 animate-pulse rounded bg-slate-200/60 dark:bg-slate-800/70" />
        <div className="h-4 w-20 animate-pulse rounded bg-slate-200/80 dark:bg-slate-800" />
      </div>
    ))}
  </div>
);

export const ErrorBox = ({ msg }) =>
  msg ? (
    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm font-medium text-rose-600 dark:text-rose-300">
      {msg}
    </div>
  ) : null;

export const Empty = ({ children }) => (
  <div className="card py-14 text-center text-sm text-slate-500 dark:text-slate-400">
    {children}
  </div>
);

export const Logo = ({ light = false }) => (
  <span className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-brand-500 to-indigo-600 shadow-md shadow-cyan-500/30">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 17l5.5-6 4 3.5L20 7"
          stroke="#fff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
    <span
      className={
        light
          ? 'text-white'
          : 'bg-gradient-to-r from-slate-900 to-brand-700 bg-clip-text text-transparent dark:from-white dark:to-cyan-300'
      }
    >
      SmartFin
    </span>
  </span>
);

export function Protected({ children, admin = false }) {
  const { user, loading } = useAuth();
  const loc = useLocation();

  if (loading) return <Spinner />;
  if (!user) {
    return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
  }
  if (admin && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export const Pagination = ({ page, pages, onChange }) =>
  pages > 1 ? (
    <div className="mt-6 flex flex-wrap justify-center gap-1.5">
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <motion.button
          key={p}
          whileHover={{ scale: 1.06, y: -1 }}
          whileTap={{ scale: 0.94 }}
          type="button"
          onClick={() => onChange(p)}
          className={`h-9 w-9 rounded-xl text-sm font-semibold transition ${
            p === page
              ? 'border border-cyan-400/50 bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/25'
              : 'border border-slate-200 bg-white/80 text-slate-700 hover:border-cyan-400/50 dark:border-cyan-400/20 dark:bg-slate-900/70 dark:text-slate-300'
          }`}
        >
          {p}
        </motion.button>
      ))}
    </div>
  ) : null;

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
  loading = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-card w-full max-w-sm p-6"
      >
        <div className="mb-3 flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                danger
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-cyan-500/15 text-cyan-400'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <TactileButton className="btn-outline" onClick={onClose} disabled={loading}>
            Cancel
          </TactileButton>
          <TactileButton
            className={danger ? 'btn-danger' : 'btn-primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </TactileButton>
        </div>
      </motion.div>
    </div>
  );
}
