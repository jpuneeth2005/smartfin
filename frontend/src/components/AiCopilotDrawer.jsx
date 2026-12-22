import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'react-toastify';
import { ArrowRight, Bot, FileText, Send, Sparkles, X } from 'lucide-react';
import client, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useDataMode } from '../context/DataModeContext';
import {
  AmberHudButton,
  PrimaryHudButton,
  RibbonBadge,
  SecondaryHudButton,
  ShortcutChip,
} from './ui';
import { formatINR } from '../utils/format';

const QUICK_PROMPTS = [
  'Biggest Leak This Month',
  'Forecast Month-End Balance',
  'Simulate 15% Food Cut',
  'Audit Outliers & Duplicates',
];

export default function AiCopilotDrawer({ open, onClose, initialPrompt = '' }) {
  const { user } = useAuth();
  const { mode } = useDataMode();
  const navigate = useNavigate();

  const [tab, setTab] = useState('copilot'); // 'copilot' | 'receipt'
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState({
    answer:
      'SmartFin Grounded Copilot ready. Ask a question or pick a diagnostic chip to query your live MongoDB telemetry.',
    highlights: [],
    suggestedAction: null,
  });

  const [receiptText, setReceiptText] = useState('');
  const [parsedReceipt, setParsedReceipt] = useState(null);

  const askCopilot = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    if (!user) {
      setResult({
        answer:
          'Sign in to run live MongoDB Copilot queries, or open Home/Analytics in Demo Mode to preview telemetry.',
        highlights: ['Auth Required for Live Copilot'],
        suggestedAction: { label: 'Sign In', route: '/login' },
      });
      return;
    }

    setBusy(true);
    try {
      const res = await client.post('/ai/copilot', { question: q, mode });
      setResult(res.data.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt) {
      setTab('copilot');
      setQuestion(initialPrompt);
      askCopilot(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  const handleParseReceipt = async () => {
    if (!receiptText.trim()) {
      toast.info('Paste receipt or UPI SMS text first');
      return;
    }
    if (!user) {
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      const res = await client.post('/ai/parse-receipt', { text: receiptText });
      setParsedReceipt(res.data.data);
      toast.success('Receipt parsed');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, x: 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 48 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card flex h-full w-full max-w-md flex-col overflow-y-auto rounded-none p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RibbonBadge label="AI COPILOT" tone="amber" icon={Sparkles} />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">
                  {mode === 'live' ? 'Live Telemetry' : mode}
                </span>
              </div>
              <SecondaryHudButton
                size="sm"
                onClick={onClose}
                className="!px-2 !py-1.5"
                aria-label="Close AI Copilot"
              >
                <X className="h-4 w-4" />
              </SecondaryHudButton>
            </div>

            <div className="mb-4 flex gap-2">
              <ShortcutChip active={tab === 'copilot'} onClick={() => setTab('copilot')}>
                <Bot className="h-3 w-3" /> Copilot Q&A
              </ShortcutChip>
              <ShortcutChip active={tab === 'receipt'} onClick={() => setTab('receipt')}>
                <FileText className="h-3 w-3" /> Receipt / UPI Parser
              </ShortcutChip>
            </div>

            {tab === 'copilot' ? (
              <div className="flex flex-1 flex-col space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((p) => (
                    <ShortcutChip
                      key={p}
                      onClick={() => {
                        setQuestion(p);
                        askCopilot(p);
                      }}
                    >
                      {p}
                    </ShortcutChip>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    askCopilot();
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    className="input flex-1"
                    placeholder="Ask about leaks, forecasts, duplicates..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                  />
                  <PrimaryHudButton type="submit" size="sm" loading={busy} aria-label="Send">
                    <Send className="h-3.5 w-3.5" />
                  </PrimaryHudButton>
                </form>

                <div className="hud-card flex-1 space-y-4 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                      Grounded Response
                    </span>
                    <span className="chip-cyan">DB-VERIFIED</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {result.answer}
                  </p>

                  {Array.isArray(result.highlights) && result.highlights.length > 0 && (
                    <div className="space-y-1.5">
                      {result.highlights.map((h) => (
                        <div
                          key={h}
                          className="rounded-lg border border-cyan-400/20 bg-cyan-500/5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-cyan-200"
                        >
                          {h}
                        </div>
                      ))}
                    </div>
                  )}

                  {result.suggestedAction && (
                    <div className="pt-2">
                      <AmberHudButton
                        size="sm"
                        onClick={() => {
                          onClose();
                          navigate(result.suggestedAction.route);
                        }}
                      >
                        {result.suggestedAction.label} <ArrowRight className="h-3.5 w-3.5" />
                      </AmberHudButton>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="label">Paste Receipt / Bank SMS / UPI Text</label>
                  <textarea
                    rows={5}
                    className="input"
                    placeholder="SWIGGY INSTAMART&#10;Date: 2026-12-20&#10;Grand Total: ₹1,249.50"
                    value={receiptText}
                    onChange={(e) => setReceiptText(e.target.value)}
                  />
                </div>
                <AmberHudButton onClick={handleParseReceipt} loading={busy} className="w-full">
                  <Sparkles className="h-3.5 w-3.5" /> Parse Receipt
                </AmberHudButton>

                {parsedReceipt && (
                  <div className="hud-card space-y-2 p-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Merchant</span>
                      <strong className="text-slate-900 dark:text-white">{parsedReceipt.merchant}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Amount</span>
                      <strong className="font-mono text-cyan-500">{formatINR(parsedReceipt.amount)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Category</span>
                      <span className="chip-cyan">{parsedReceipt.category}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Date</span>
                      <span className="font-mono text-xs">{parsedReceipt.date}</span>
                    </div>
                    <div className="pt-2">
                      <PrimaryHudButton
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          onClose();
                          navigate('/transactions');
                        }}
                      >
                        Open Ledger to Save
                      </PrimaryHudButton>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
