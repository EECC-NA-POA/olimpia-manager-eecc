import type { CampoModelo } from '@/types/dynamicScoring';
import { parseDecimal } from '../scoring';
import { BOWLING_FRAMES, countPlacedTargets, FRAME_MAX, getTargetWords, readTargetRules, TARGET_DEFAULTS, type TargetRules } from '../targets';
import { readVenue } from '../venues';
import { type RoundVenue, roundVenues } from '../venues/rounds';
import { count, type Template, toText } from './template';

/** Boliche: a pista mostra o total da partida, ou o juiz conta os pinos de cada bola */
export type PinCount = 'lane' | 'judge';
/** Argola: quanto vale cada pino */
export type PegValues = 'one' | 'units' | 'tens';

export interface RoundAnswers {
  targets: number;
  perTarget: number;
  rounds: number;
  shots: number;
  pinCount: PinCount;
  pegValues: PegValues;
  /** Só quando não se sabe o lugar: nos outros, quanto vale cada uma já é conhecido */
  shotValue: string;
}
/** O lugar é uma resposta de toda modalidade, e aqui muda a ficha */
type WithVenue = RoundAnswers & { venue?: RoundVenue | null };

export const PEG_VALUES: Record<PegValues, number[]> = { one: [1], units: [1, 2, 3, 4, 5], tens: [10, 20, 30, 40, 50] };
const LANE_TOTAL_MAX = 300;

/** As respostas do jeito que a montagem e o juiz vão ler */
export function toTargetRules({ venue = null, targets, perTarget, rounds, shots, pinCount, pegValues, shotValue }: WithVenue): TargetRules {
  const values = venue === 'pegs' ? PEG_VALUES[pegValues] : null;
  const common = { venue, targets, perTarget, rounds, shots, values };
  if (venue === 'bowling') {
    return pinCount === 'lane'
      ? { ...common, shots: 1, max: LANE_TOTAL_MAX }
      : { ...common, rounds: Math.min(rounds, BOWLING_FRAMES), shots: 2, max: FRAME_MAX };
  }
  const best = values ? Math.max(...values) : venue ? 10 : parseDecimal(shotValue) ?? 0;
  return { ...common, max: Math.round(shots * best * 100) / 100 };
}

/** O mais comum em cada lugar, para quando ele muda */
export const suggestRounds = (venue: RoundVenue | null, isForKids = false): Partial<RoundAnswers> => {
  const defaults = TARGET_DEFAULTS[venue ?? 'target'];
  return { ...defaults, shots: isForKids && venue === 'target' ? 3 : defaults.shots, pinCount: 'lane', pegValues: 'one' };
};

/** Ganha quem soma mais pontos em séries de flechas, tiros, bolas ou argolas */
export const rounds: Template<RoundAnswers> = {
  suggest: ({ text, isForKids }) => {
    const venue = roundVenues.find(({ isIn }) => isIn(text))?.venue ?? null;
    return { ...suggestRounds(venue, isForKids), shotValue: '10' } as RoundAnswers;
  },
  read: ({ fields, result, parts }, suggested) => {
    if (parts.length === 0) return null;
    const saved = readTargetRules(fields as CampoModelo[], (readVenue(result.metadados ?? {}) as RoundVenue | undefined) ?? null);
    const heats = fields.find(({ chave_campo: key }) => key === 'baterias')?.metadados;
    const values = saved.values;
    return {
      targets: heats?.baterias ? saved.targets : Math.max(suggested.targets, countPlacedTargets(fields as CampoModelo[])),
      perTarget: heats?.por_raia ?? suggested.perTarget,
      rounds: parts.length,
      shots: saved.shots,
      pinCount: saved.shots === 2 ? 'judge' : 'lane',
      pegValues: (Object.keys(PEG_VALUES) as PegValues[]).find(key => values && PEG_VALUES[key].join() === values.join()) ?? suggested.pegValues,
      shotValue: toText(parts[0].metadados?.max && parts[0].metadados.max / saved.shots, suggested.shotValue),
    };
  },
  getSheet: (answers: WithVenue) => {
    const { venue, targets, perTarget, rounds: total, shots, max, values } = toTargetRules(answers);
    const { round } = getTargetWords(venue, shots);
    return {
      resultType: 'pontos',
      main: { label: 'Total de pontos', extras: { modelo: 'rounds', calculo: 'soma', tiros: shots, ...(values && { valores: values }) } },
      parts: count(total, number => ({
        key: `serie_${number}`,
        label: `${number}ª ${round.saved}`,
        type: 'number',
        min: '0',
        max: toText(max, ''),
        extras: { parte: true },
      })),
      heats: { usesHeats: true, lanes: String(targets), allowsFinal: false, heatExtras: { por_raia: perTarget } },
    };
  },
};
