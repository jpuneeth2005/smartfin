import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  BarChart3,
  Eye,
  EyeOff,
  Lock,
  PiggyBank,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo, PageTransition, TactileButton } from '../components/ui';

const SHOWCASE_FEATURES = [
  {
    title: 'Real-Time Cashflow HUD',
    desc: 'Track income, expenses, and net savings in Indian Rupees with zero latency.',
    icon: TrendingUp,
  },
  {
    title: 'Automated Budget Thresholds',
    desc: 'Receive instant warning and exceeded alerts for every spending category.',
    icon: Target,
  },
  {
    title: 'Precision Chart Suite',
    desc: 'Interactive trend curves, donut breakdowns, and monthly savings gauges.',
    icon: BarChart3,
  },
];

function PasswordInput({ value, onChange, placeholder = 'Password', id, error }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className={`input pr-10 ${error ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          required
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          className="absolute right-3 top-3 text-slate-400 hover:text-cyan-400"
          aria-label="Toggle password"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs font-medium text-rose-500">{error}</p>}
    </div>
  );
}

function AuthSplitShell({ mode, children }) {
  const nav = useNavigate();

  return (
    <PageTransition className="py-4 sm:py-8">
      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        {/* Left Flagship Showcase Panel */}
        <div className="glass-card relative flex flex-col justify-between overflow-hidden p-6 sm:p-9 lg:col-span-7">
          <div
            className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip-cyan">
                <ShieldCheck className="h-3.5 w-3.5" /> JWT SECURED
              </span>
              <span className="chip-gold">PERSONAL FINANCE HUD</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Your financial command center,{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-brand-400 to-amber-300 bg-clip-text text-transparent">
                always in sync.
              </span>
            </h1>
            <p className="mt-3 max-w-xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              Sign in or create your SmartFin account to unlock real-time transaction tracking, monthly budget guardrails, and interactive analytics.
            </p>

            {/* Animated Live-Style KPI Preview Card */}
            <motion.div
              whileHover={{ y: -3 }}
              className="mt-6 rounded-2xl border border-cyan-400/25 bg-slate-900/90 p-5 text-white shadow-xl"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
                    <PiggyBank className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Monthly Savings Preview
                    </p>
                    <p className="text-xl font-extrabold text-white">₹50,800 saved</p>
                  </div>
                </div>
                <span className="chip-gold">+18.2% vs last mo</span>
              </div>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: '74%' }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-brand-500 to-amber-400"
                />
              </div>
            </motion.div>
          </div>

          {/* 3 Feature Callouts */}
          <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
            {SHOWCASE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-slate-200/70 bg-white/60 p-3.5 dark:border-cyan-400/15 dark:bg-slate-900/50"
                >
                  <Icon className="h-4 w-4 text-cyan-500" />
                  <h3 className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Neon-Glass Auth Terminal */}
        <div className="glass-card flex flex-col justify-center p-6 sm:p-8 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <Logo />
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-cyan-300/80">
              <Lock className="h-3.5 w-3.5" /> Encrypted
            </span>
          </div>

          {/* Animated Sign In / Create Account Switcher */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-cyan-400/20 dark:bg-slate-900/80">
            {[
              { id: 'login', label: 'Sign In', to: '/login' },
              { id: 'register', label: 'Create Account', to: '/register' },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => nav(tab.to)}
                  className="relative rounded-lg py-2 text-sm font-semibold transition"
                >
                  {active && (
                    <motion.span
                      layoutId="auth-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 shadow-md shadow-cyan-500/25"
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      active ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>

          {children}
        </div>
      </div>
    </PageTransition>
  );
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ email: '', password: '', remember: true });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const validate = () => {
    const next = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
      next.email = 'Please enter a valid email address';
    }
    if (!f.password) {
      next.password = 'Password is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const u = await login(f.email.trim(), f.password, f.remember);
      nav(u?.role === 'admin' ? '/admin' : loc.state?.from || '/dashboard', { replace: true });
    } catch {
      // Toast handled in AuthContext
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitShell mode="login">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">Welcome back</h2>
      <p className="mb-5 mt-1 text-sm text-slate-500 dark:text-slate-400">
        Access your personal finance HUD
      </p>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            className={`input ${errors.email ? 'border-rose-500 focus:border-rose-500' : ''}`}
            placeholder="you@example.com"
            required
            value={f.email}
            onChange={(e) => {
              setF({ ...f, email: e.target.value });
              if (errors.email) setErrors({ ...errors, email: '' });
            }}
          />
          {errors.email && <p className="mt-1 text-xs font-medium text-rose-500">{errors.email}</p>}
        </div>

        <div>
          <label className="label" htmlFor="login-password">Password</label>
          <PasswordInput
            id="login-password"
            value={f.password}
            error={errors.password}
            onChange={(e) => {
              setF({ ...f, password: e.target.value });
              if (errors.password) setErrors({ ...errors, password: '' });
            }}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={f.remember}
            onChange={(e) => setF({ ...f, remember: e.target.checked })}
            className="rounded border-slate-300 text-cyan-500 focus:ring-cyan-400"
          />
          Keep me signed in
        </label>

        <TactileButton type="submit" className="btn-primary w-full py-3" loading={busy}>
          {busy ? 'Authenticating…' : 'Sign In to SmartFin'}
        </TactileButton>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
        New to SmartFin?{' '}
        <Link to="/register" className="font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400">
          Create an account
        </Link>
      </p>
    </AuthSplitShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: '' });
  };

  const validate = () => {
    const next = {};
    if (f.name.trim().length < 2 || f.name.trim().length > 50) {
      next.name = 'Name must be between 2 and 50 characters';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) {
      next.email = 'Please enter a valid email address';
    }
    if (f.password.length < 8 || !/(?=.*[a-zA-Z])(?=.*[0-9])/.test(f.password)) {
      next.password = 'Min 8 characters with at least one letter and one number';
    }
    if (f.password !== f.confirmPassword) {
      next.confirmPassword = 'Passwords do not match';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    setBusy(true);
    try {
      await register({
        name: f.name.trim(),
        email: f.email.trim(),
        password: f.password,
        confirmPassword: f.confirmPassword,
      });
      nav('/dashboard', { replace: true });
    } catch {
      // Toast handled in AuthContext
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplitShell mode="register">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">Create your account</h2>
      <p className="mb-5 mt-1 text-sm text-slate-500 dark:text-slate-400">
        Initialize your personal finance workspace
      </p>

      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <div>
          <label className="label" htmlFor="reg-name">Full name</label>
          <input
            id="reg-name"
            className={`input ${errors.name ? 'border-rose-500 focus:border-rose-500' : ''}`}
            placeholder="Aarav Sharma"
            required
            value={f.name}
            onChange={set('name')}
          />
          {errors.name && <p className="mt-1 text-xs font-medium text-rose-500">{errors.name}</p>}
        </div>

        <div>
          <label className="label" htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            className={`input ${errors.email ? 'border-rose-500 focus:border-rose-500' : ''}`}
            placeholder="you@example.com"
            required
            value={f.email}
            onChange={set('email')}
          />
          {errors.email && <p className="mt-1 text-xs font-medium text-rose-500">{errors.email}</p>}
        </div>

        <div>
          <label className="label" htmlFor="reg-password">Password</label>
          <PasswordInput
            id="reg-password"
            value={f.password}
            error={errors.password}
            onChange={set('password')}
          />
          {!errors.password && (
            <p className="mt-1 text-xs text-slate-400">
              Min 8 characters, with at least one letter and one number
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="reg-confirm">Confirm password</label>
          <PasswordInput
            id="reg-confirm"
            value={f.confirmPassword}
            error={errors.confirmPassword}
            onChange={set('confirmPassword')}
            placeholder="Confirm password"
          />
        </div>

        <TactileButton type="submit" className="btn-primary w-full py-3" loading={busy}>
          {busy ? 'Creating account…' : 'Create SmartFin Account'}
        </TactileButton>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400">
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}
