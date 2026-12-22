import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Bot, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import TransactionModal from './TransactionModal';
import AiCopilotDrawer from './AiCopilotDrawer';
import { AmberHudButton, PrimaryHudButton, SecondaryHudButton } from './ui';

export default function FloatingDock() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showTop, setShowTop] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotPrompt, setCopilotPrompt] = useState('');

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 240);
    const onQuick = () => {
      if (!user) {
        navigate('/login');
        return;
      }
      setQuickOpen(true);
    };
    const onCopilot = (e) => {
      setCopilotPrompt(e?.detail?.prompt || '');
      setCopilotOpen(true);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('smartfin:open-quick-log', onQuick);
    window.addEventListener('smartfin:open-copilot', onCopilot);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('smartfin:open-quick-log', onQuick);
      window.removeEventListener('smartfin:open-copilot', onCopilot);
    };
  }, [user, navigate]);

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {showTop && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              <SecondaryHudButton
                size="sm"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="Scroll to top"
              >
                <ArrowUp className="h-3.5 w-3.5 text-cyan-400" />
                Top
              </SecondaryHudButton>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 rounded-2xl border border-cyan-400/30 bg-white/90 p-2 shadow-[0_0_32px_rgba(14,165,233,0.22)] backdrop-blur-xl dark:bg-[#0b132b]/90">
          <AmberHudButton
            size="sm"
            onClick={() => {
              setCopilotPrompt('');
              setCopilotOpen(true);
            }}
          >
            <Bot className="h-3.5 w-3.5" />
            AI Copilot
          </AmberHudButton>
          <PrimaryHudButton
            size="sm"
            onClick={() => {
              if (!user) {
                navigate('/login');
                return;
              }
              setQuickOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Quick Log
          </PrimaryHudButton>
        </div>
      </div>

      <TransactionModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSaved={() => window.dispatchEvent(new CustomEvent('smartfin:tx-created'))}
      />

      <AiCopilotDrawer
        open={copilotOpen}
        initialPrompt={copilotPrompt}
        onClose={() => setCopilotOpen(false)}
      />
    </>
  );
}
