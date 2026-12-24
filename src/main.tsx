
import './lib/oldPhones';
import './lib/install';
import React from 'react';
import ReactDOM from 'react-dom/client';
import './i18n'; // Initialize i18n before App
import App from './App';
import './index.css';
import './styles/rich-text-editor.css';  // Import the rich text editor styles
import './styles/rich-text.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';

// QueryClient is now created in App.tsx to avoid duplicates
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);
