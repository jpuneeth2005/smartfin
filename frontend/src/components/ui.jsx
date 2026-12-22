import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { motion, useSpring, useTransform } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const HUD_SPRING = { type: 'spring', stiffness: 420, damping: 24 };

export const Spinner = ({ className = 'py-20' }) => (
  <div className={`flex justify-center ${className}`}>
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-cyan-500/20 border-t-cyan-400" />
  </div>
);

export const BtnSpinner = () => (
  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
);

const HudButtonBase = ({
  children,
  variantClass = 'hud-btn-primary',
  size = 'md',
  className = '',
  loading = false,
  disabled = false,
  type = 'button',
  ...props
}) => {
  const sizeClass = size === 'sm' ? 'hud-btn-sm' : 'hud-btn';
  return (
    <motion.button
      whileHover={disabled || loading ? undefined : { scale: 1.03, y: -2 }}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      transition={HUD_SPRING}
      type={type}
      disabled={disabled || loading}
      className={`${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {loading && <BtnSpinner />}
      {children}
    </motion.button>
  );
};

export const PrimaryHudButton = (props) => (
  <HudButtonBase variantClass="hud-btn-primary" {...props} />
);

export const SecondaryHudButton = (props) => (
  <HudButtonBase variantClass="hud-btn-secondary" {...props} />
);

export const DangerHudButton = (props) => (
  <HudButtonBase variantClass="hud-btn-danger" {...props} />
);

export const AmberHudButton = (props) => (
  <HudButtonBase variantClass="hud-btn-amber" {...props} />
);

export const TactileButton = ({
  children,
  className = 'hud-btn-primary',
  loading = false,
  disabled = false,
  type = 'button',
  size = 'md',
  ...props
}) => {
  const sizeClass = size === 'sm' || className.includes('!py-1.5') ? 'hud-btn-sm' : 'hud-btn';
  return (
    <motion.button
      whileHover={disabled || loading ? undefined : { scale: 1.03, y: -2 }}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      transition={HUD_SPRING}
      type={type}
      disabled={disabled || loading}
      className={`${sizeClass} ${className}`}
      {...props}
    >
      {loading && <BtnSpinner />}
      {children}
    </motion.button>
  );
};

const RIBBON_TONES = {
  cyan: 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white shadow-cyan-500/30',
  emerald: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/30',
  amber: 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-amber-500/30',
  rose: 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-rose-500/30',
  violet: 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-indigo-500/30',
};

export const RibbonBadge = ({ label, tone = 'cyan', className = '', icon: Icon }) => (
  <span className={`hud-ribbon ${RIBBON_TONES[tone] || RIBBON_TONES.cyan} ${className}`}>
    {Icon && <Icon className="h-3 w-3" />}
    {label}
  </span>
);

export const ShortcutChip = ({
  children,
  active = false,
  onClick,
  className = '',
  type = 'button',
  ...props
}) => (
  <motion.button
    whileHover={{ scale: 1.03, y: -1 }}
    whileTap={{ scale: 0.96 }}
    transition={HUD_SPRING}
    type={type}
    onClick={onClick}
    className={`hud-chip cursor-pointer ${
      active
        ? 'border-cyan-400/75 bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-indigo-500/25 text-cyan-700 shadow-[0_0_16px_rgba(14,165,233,0.3)] dark:text-cyan-200'
        : 'border-slate-300 bg-white/80 text-slate-600 hover:border-cyan-400/50 hover:text-cyan-700 dark:border-cyan-400/20 dark:bg-[#070d1f]/80 dark:text-slate-300 dark:hover:border-cyan-400/55 dark:hover:text-cyan-200'
    } ${className}`}
    {...props}
  >
    {children}
  </motion.button>
);

export const ThresholdRail = ({
  value = 0,
  max = 100,
  label,
  tone = 'cyan',
  className = '',
}) => {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));
  const barGradients = {
    cyan: 'from-cyan-400 via-teal-400 to-indigo-500',
    emerald: 'from-emerald-400 via-teal-400 to-cyan-500',
    amber: 'from-amber-400 via-orange-400 to-rose-500',
    rose: 'from-rose-500 via-red-500 to-amber-500',
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>{label}</span>
          <span className="font-mono text-[11px] font-bold text-cyan-600 dark:text-cyan-300">
            {pct.toFixed(0)}%
          </span>
        </div>
      )}
      <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-slate-200/80 bg-slate-200/80 dark:border-cyan-400/20 dark:bg-[#050816]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className={`h-full rounded-full bg-gradient-to-r ${barGradients[tone] || barGradients.cyan} shadow-[0_0_12px_rgba(14,165,233,0.45)]`}
        />
        <motion.span
          initial={{ left: '0%' }}
          animate={{ left: `calc(${pct}% - 6px)` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)] dark:border-[#050816]"
        />
      </div>
    </div>
  );
};

export const AnimatedNumber = ({
  value = 0,
  formatter = (v) => Math.round(v).toLocaleString('en-IN'),
  className = '',
}) => {
  const spring = useSpring(0, { stiffness: 110, damping: 20, mass: 0.8 });
  const display = useTransform(spring, (latest) => formatter(latest));
  const [text, setText] = useState(() => formatter(Number(value) || 0));

  useEffect(() => {
    spring.set(Number(value) || 0);
  }, [spring, value]);

  useEffect(() => {
    const unsub = display.on('change', (latest) => setText(latest));
    return () => unsub();
  }, [display]);

  return <span className={className}>{text}</span>;
};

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
    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-indigo-600 shadow-md shadow-cyan-500/30">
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
          : 'bg-gradient-to-r from-slate-900 to-sky-700 bg-clip-text text-transparent dark:from-cyan-200 dark:via-teal-200 dark:to-amber-200'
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
          transition={HUD_SPRING}
          type="button"
          onClick={() => onChange(p)}
          className={`hud-btn-sm !h-9 !w-9 !px-0 ${
            p === page ? 'hud-btn-primary' : 'hud-btn-secondary'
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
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
          <SecondaryHudButton
            size="sm"
            onClick={onClose}
            className="!px-2 !py-1.5"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </SecondaryHudButton>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <SecondaryHudButton onClick={onClose} disabled={loading}>
            Cancel
          </SecondaryHudButton>
          {danger ? (
            <DangerHudButton onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </DangerHudButton>
          ) : (
            <PrimaryHudButton onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </PrimaryHudButton>
          )}
        </div>
      </motion.div>
    </div>
  );
}
