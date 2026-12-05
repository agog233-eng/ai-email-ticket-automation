import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './styles/index.css';
import App from './App';
import { ToastProvider } from './components/ui';
import { HealthProvider } from './hooks/HealthProvider';
import { CountsProvider } from './hooks/CountsProvider';
import { initPrivacyMode } from './lib/privacy';

// ?privacy=1 masks all email addresses on screen (for demos and screenshots).
initPrivacyMode();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <HealthProvider>
          <CountsProvider>
            <App />
          </CountsProvider>
        </HealthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
