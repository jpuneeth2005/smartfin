import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';
import { DataModeProvider } from './context/DataModeContext.jsx';
import './index.css';

function ThemedToasts() {
  const { theme } = useTheme();
  return <ToastContainer position="top-right" autoClose={2500} theme={theme} />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <DataModeProvider>
          <AuthProvider>
            <App />
            <ThemedToasts />
          </AuthProvider>
        </DataModeProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
