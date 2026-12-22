import { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'react-toastify';

const STORAGE_KEY = 'smartfin-data-mode';
const VALID_MODES = ['live', 'demo_salaried', 'demo_student'];

const DataModeContext = createContext({
  mode: 'live',
  isDemo: false,
  setMode: () => {},
  cycleMode: () => {},
  dateRange: { from: '', to: '' },
  setDateRange: () => {},
  selectedCategory: '',
  setSelectedCategory: () => {},
  selectedBracket: '',
  setSelectedBracket: () => {},
});

export const useDataMode = () => useContext(DataModeContext);

export function DataModeProvider({ children }) {
  const [mode, setModeState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return VALID_MODES.includes(saved) ? saved : 'live';
  });

  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBracket, setSelectedBracket] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
    localStorage.setItem('smartfin-demo-mode', String(mode !== 'live'));
  }, [mode]);

  const setMode = (nextMode, notify = true) => {
    if (!VALID_MODES.includes(nextMode)) return;
    setModeState(nextMode);
    if (notify) {
      const labels = {
        live: 'Live Account Mode',
        demo_salaried: 'Demo Scenario: Salaried Pro',
        demo_student: 'Demo Scenario: Student',
      };
      toast.info(`Switched to ${labels[nextMode]}`);
    }
  };

  const cycleMode = () => {
    const idx = VALID_MODES.indexOf(mode);
    const next = VALID_MODES[(idx + 1) % VALID_MODES.length];
    setMode(next, true);
  };

  return (
    <DataModeContext.Provider
      value={{
        mode,
        isDemo: mode !== 'live',
        setMode,
        cycleMode,
        dateRange,
        setDateRange,
        selectedCategory,
        setSelectedCategory,
        selectedBracket,
        setSelectedBracket,
      }}
    >
      {children}
    </DataModeContext.Provider>
  );
}
