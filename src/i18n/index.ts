import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Import translation files
import ptBR from './locales/pt-BR.json';
import esES from './locales/es-ES.json';
import enUS from './locales/en-US.json';

// Supported languages
export const SUPPORTED_LANGUAGES = ['pt-BR', 'es-ES', 'en-US'] as const;
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];

// Default/fallback language
export const DEFAULT_LANGUAGE: SupportedLanguage = 'pt-BR';

// Storage key for language preference
const LANGUAGE_STORAGE_KEY = 'olimpia-language';

// Translation resources
const resources = {
    'pt-BR': { translation: ptBR },
    'es-ES': { translation: esES },
    'en-US': { translation: enUS }
};

// Initialize i18next
i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        lng: DEFAULT_LANGUAGE,           // força pt-BR como idioma inicial
        fallbackLng: DEFAULT_LANGUAGE,
        supportedLngs: SUPPORTED_LANGUAGES as unknown as string[],

        // Detecção: apenas localStorage (preferência explícita do usuário), nunca navigator
        detection: {
            order: ['localStorage'],
            lookupLocalStorage: LANGUAGE_STORAGE_KEY,
            caches: ['localStorage']
        },

        interpolation: {
            escapeValue: false
        },

        react: {
            useSuspense: false
        }
    });

// Se o idioma armazenado era en-US (padrão antigo), limpa para usar pt-BR
if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === 'en-US') {
        localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    }
}

export default i18n;
