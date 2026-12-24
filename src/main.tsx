import './lib/oldPhones';
import './lib/install';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { loadLanguage } from './i18n/language';
import { reloadWhenOnline } from './lib/lazyPage';
import './index.css';
import './styles/rich-text-editor.css';  // Import the rich text editor styles
import './styles/rich-text.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';

// O App só entra depois do idioma: há textos montados uma vez só, quando o arquivo deles abre.
// QueryClient is now created in App.tsx to avoid duplicates
loadLanguage().then(() => import('./App')).catch(reloadWhenOnline).then(({ default: App }) => ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>,
));
