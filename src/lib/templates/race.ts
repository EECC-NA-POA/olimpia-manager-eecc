import { getHeatSettings } from '../scoring';
import { normalizeText } from '../text';
import type { Template } from './template';

export type RaceStart = 'lanes' | 'heats' | 'single';

export interface RaceAnswers {
  start: RaceStart;
  lanes: number;
  hasFinal: boolean;
  /** As outras modalidades que largam na mesma hora */
  together: number[];
  /** Quantos correm em cada equipe do revezamento. Nulo quando ninguém disse. */
  perTeam: number | null;
}

const OPEN_WATER = /travessia|aguas? abertas?|maratona aquatica/;
export const isOpenWater = (name: string) => OPEN_WATER.test(normalizeText(name));
/** "Livre" só é nado com a distância da piscina: "Tema livre", "Lance livre" e "Corrida livre" não são */
export const SWIMMING = /natacao|nado|borboleta|medley|crawl|costas|\bpeito\b|^(?!.*(corrida|caminhada|marcha|\blance))(?=.*(estilo|revezamento|(^|\D)(25|50|100|200|400|800|1[.]?500)(\D|$))).*\blivres?\b/;
/** Só para prova de tempo. Travessia a nado não tem raia. */
export const isSwimming = (name: string) => (SWIMMING.test(normalizeText(name)) || /piscina/i.test(name)) && !isOpenWater(name);
const LONG = /maratona|rustica|trilha|\brua\b|\bkm\b|\d\s*k\b|cicl|\bbike|\bbici|\bpedal|\bmtb\b|caminhada|marcha|milha|\b(?:[89]00|[1-9][.]?\d00|[1-9]\d[.]?000)\s*m/;
export const isLongRace = (name: string) => isOpenWater(name) || (LONG.test(normalizeText(name)) && !isSwimming(name));

/** Só a pista e a piscina têm raia. Sem saber o lugar, pode ser. */
export const hasLanes = (venue: string | null | undefined) => !venue || venue === 'track' || venue === 'pool';

/** Raia escolhida antes de trocar o lugar não vale na rua nem na água aberta */
export const getRaceStart = ({ start, venue }: { start: RaceStart; venue?: string | null }): RaceStart =>
  start === 'lanes' && !hasLanes(venue) ? 'single' : start;

/** 4x100 e 4x50. Vale quando as regras não dizem quantos são. */
export const RELAY_SIZE = 4;

/** Ganha quem faz o menor tempo */
export const race: Template<RaceAnswers> = {
  suggest: ({ text }) => ({
    start: isLongRace(text) ? 'single' : 'lanes',
    lanes: isSwimming(text) ? 6 : 8,
    hasFinal: !isSwimming(text),
    together: [],
    perTeam: Number(text.match(/\b(\d{1,2})\s*x\s*\d/)?.[1]) || null,
  }),
  read: ({ fields }, suggested) => {
    const heats = getHeatSettings(fields);
    const saved = fields.find(({ chave_campo: key }) => key === 'baterias')?.metadados;
    return {
      start: !heats.enabled ? 'single' : heats.lanes ? 'lanes' : 'heats',
      lanes: heats.lanes || suggested.lanes,
      hasFinal: heats.enabled ? heats.allowsFinal : suggested.hasFinal,
      together: saved?.larga_com ?? [],
      perTeam: saved?.por_equipe ?? suggested.perTeam,
    };
  },
  getSheet: ({ lanes, hasFinal, together, perTeam, ...answers }: RaceAnswers & { venue?: string | null }) => {
    const start = getRaceStart(answers);
    return {
      resultType: 'tempo',
      main: { label: 'Tempo', extras: { modelo: 'race' } },
      heats: {
        usesHeats: start !== 'single',
        lanes: start === 'lanes' ? String(lanes) : '',
        allowsFinal: start !== 'single' && hasLanes(answers.venue) && hasFinal,
        heatExtras: { larga_com: start !== 'lanes' && together.length > 0 ? together : undefined, por_equipe: perTeam ?? undefined },
      },
    };
  },
};
