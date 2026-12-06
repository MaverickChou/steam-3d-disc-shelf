import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './i18n';
import { CustomizationProvider } from './contexts/CustomizationContext';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <CustomizationProvider>
        <App />
      </CustomizationProvider>
    </LanguageProvider>
  </StrictMode>,
);
