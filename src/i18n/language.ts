import type { Locale } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';

/** Os idiomas do sistema, com o nome de cada um nele mesmo */
export const LANGUAGES = [
  { code: 'pt-BR', name: 'Português' },
  { code: 'es-ES', name: 'Español' },
  { code: 'en-US', name: 'English' },
] as const;
export type Language = typeof LANGUAGES[number]['code'];

/** Com `false`, ninguém vê o seletor e tudo volta a abrir em português, também para quem já tinha escolhido outro idioma */
export const HAS_LANGUAGES = true as boolean;

/** Chave nova: a antiga `olimpia-language` pode ter um idioma que a pessoa nunca escolheu */
const STORAGE_KEY = 'olimpia_idioma';

type Dictionary = Record<string, string>;
/** O dicionário e o nome dos meses e dos dias. Só quem escolheu o idioma baixa. O inglês das datas já vem com o date-fns. */
const LOADERS: Record<Exclude<Language, 'pt-BR'>, () => Promise<[{ default: Dictionary }, Locale]>> = {
  'es-ES': () => Promise.all([import('./locales/es-ES.json'), import('date-fns/locale/es').then(({ es }) => es)]),
  'en-US': () => Promise.all([import('./locales/en-US.json'), enUS]),
};

let current: Language = 'pt-BR';
let dictionary: Dictionary | null = null;
let dateLocale: Locale = ptBR;

export const getLanguage = () => current;
/** Nulo em português */
export const getDictionary = () => dictionary;
export const getDateLocale = () => dateLocale;

function readChosen(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.find(({ code }) => HAS_LANGUAGES && code === saved)?.code ?? 'pt-BR';
  } catch {
    return 'pt-BR';
  }
}

/** Chamar antes de importar o App. Se o arquivo do idioma não baixar, o sistema abre em português. */
export async function loadLanguage() {
  const chosen = readChosen();
  if (chosen === 'pt-BR') return;
  try {
    const [file, locale] = await LOADERS[chosen]();
    dictionary = file.default;
    dateLocale = locale;
    current = chosen;
    document.documentElement.lang = chosen;
  } catch (error) {
    console.error('O idioma não baixou:', error);
  }
}

/** A página recarrega: assim todo texto sai no idioma novo, também os que são montados uma vez só */
export function changeLanguage(language: Language) {
  try { localStorage.setItem(STORAGE_KEY, language); } catch { return; }
  window.location.reload();
}
