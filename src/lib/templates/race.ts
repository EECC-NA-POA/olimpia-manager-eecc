import { getHeatSettings } from '../scoring';
import { normalizeText } from '../text';
import type { Template } from './template';

export type RaceStart = 'lanes' | 'heats' | 'single';

export interface RaceAnswers {
  start: RaceStart;
  lanes: number;
  hasFinal: boolean;
}

const SWIMMING = /natacao|nado|piscina|borboleta|medley|crawl|costas|\bpeito\b|^(?!.*(corrida|caminhada|marcha)).*\blivre\b/;
/** Só para prova de tempo: "50 m livre" é natação, "Corrida livre" não */
export const isSwimming = (name: string) => SWIMMING.test(normalizeText(name));
const LONG = /maratona|rustica|trilha|\brua\b|\bkm\b|ciclismo|caminhada|milha|\b(?:[89]00|[1-9][.]?\d00|[1-9]\d[.]?000)\s*m/;

export const isLongRace = (name: string) => LONG.test(normalizeText(name)) && !isSwimming(name);

/** Ganha quem faz o menor tempo */
export const race: Template<RaceAnswers> = {
  suggest: ({ text }) => ({ start: isLongRace(text) ? 'single' : 'lanes', lanes: isSwimming(text) ? 6 : 8, hasFinal: !isSwimming(text) }),
  read: ({ fields }, suggested) => {
    const heats = getHeatSettings(fields);
    return {
      start: !heats.enabled ? 'single' : heats.lanes ? 'lanes' : 'heats',
      lanes: heats.lanes || suggested.lanes,
      hasFinal: heats.enabled ? heats.allowsFinal : suggested.hasFinal,
    };
  },
  getSheet: ({ start, lanes, hasFinal }) => ({
    resultType: 'tempo',
    main: { label: 'Tempo', extras: { modelo: 'race' } },
    heats: { usesHeats: start !== 'single', lanes: start === 'lanes' ? String(lanes) : '', allowsFinal: start !== 'single' && hasFinal },
  }),
};
