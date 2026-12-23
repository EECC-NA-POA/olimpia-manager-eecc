import type { CampoModelo } from '@/types/dynamicScoring';
import { getCalculation, getHeatSettings, getScoringFields, parseDecimal } from './scoring';
import { changeResultType, createField, type FormField, type ModelForm, type ResultType, type TemplateMetadata, toForm } from './scoringModelForm';
import { normalizeText } from './text';

/** Os jeitos de ganhar uma modalidade. Cada um já sabe o que o juiz preenche. */
export type TemplateKind = NonNullable<TemplateMetadata['modelo']>;
export type RaceStart = 'lanes' | 'heats' | 'single';
export type GameResult = NonNullable<TemplateMetadata['decide']>;

export interface Criterion {
  label: string;
  /** 2 quando vale o dobro */
  weight: number;
}

export interface TemplateAnswers {
  kind: TemplateKind | null;
  start: RaceStart;
  lanes: number;
  hasFinal: boolean;
  attempts: number;
  extraAttempts: number;
  maxDistance: string;
  rounds: number;
  shots: number;
  shotValue: string;
  criteria: Criterion[];
  /** "0-10" */
  scale: string;
  gameResult: GameResult;
}

interface ModalityHints {
  nome: string;
  tipo_pontuacao: string | null;
  faixa_etaria: string | null;
}

/** Na ordem: "Lançamento de dardo" é lançamento antes de ser tiro, "Tênis de mesa" é jogo */
const NAME_HINTS: [TemplateKind, RegExp][] = [
  ['criteria', /poesia|poema|declama|danca|oratoria|music|canto|teatro|ginastica|desenho|foto|kata|literari|redacao|conto|artistic|ornamenta/],
  ['games', /vol[ei]i|futsal|futebol|basquet|handebol|tenis|ping|xadrez|\bdama|queimada|judo|luta|truco|badminton|peteca|cabo de guerra/],
  ['rounds', /\barco|\btiro|boliche|argola|alvo/],
  ['attempts', /salto|dardo|\bpeso|\bdisco|martelo|pelota|lancamento|arremesso/],
  ['race', /corrida|natacao|nado|revezamento|maratona|ciclismo|metros|\bkm\b|caminhada|\blivre\b|borboleta|medley|crawl|costas|\bpeito\b/],
];
const SWIMMING = /natacao|nado|piscina|borboleta|medley|crawl|costas|\bpeito\b|^(?!.*(corrida|caminhada|marcha)).*\blivre\b/;
/** Só para prova de tempo: "50 m livre" é natação, "Corrida livre" não */
export const isSwimming = (name: string) => SWIMMING.test(normalizeText(name));
const LONG_RACE = /maratona|rustica|trilha|\brua\b|\bkm\b|ciclismo|caminhada|milha|\b(?:[89]00|[1-9][.]?\d00|[1-9]\d[.]?000)\s*m/;

const MAX_DISTANCES: [RegExp, string][] = [[/triplo/, '18'], [/altura/, '3'], [/salto/, '9'], [/\bpeso/, '25']];

const CRITERIA = {
  spoken: ['Interpretação', 'Dicção e voz', 'Expressão e postura', 'Memorização', 'Emoção'],
  written: ['Criatividade', 'Linguagem', 'Ritmo', 'Mensagem', 'Correção da língua'],
  dance: ['Técnica', 'Criatividade', 'Ritmo e musicalidade', 'Expressão', 'Sincronia', 'Figurino'],
  other: ['Técnica', 'Criatividade', 'Apresentação', 'Expressão', 'Originalidade'],
};
const START_WITH = 4;

export function getCriteriaOptions(name: string): string[] {
  const text = normalizeText(name);
  if (/declama|oratoria|falad/.test(text)) return CRITERIA.spoken;
  if (/poesia|poema|redacao|conto|literari/.test(text)) return CRITERIA.written;
  return /danca|ginastica/.test(text) ? CRITERIA.dance : CRITERIA.other;
}

/** Respostas de partida, tiradas do nome da modalidade. A organização só confirma. */
export function suggestAnswers({ nome, tipo_pontuacao, faixa_etaria }: ModalityHints): TemplateAnswers {
  const text = normalizeText(nome);
  const byType: Record<string, TemplateKind> = { tempo: 'race', distancia: 'attempts' };
  const isForKids = /infantil/i.test(faixa_etaria ?? '') || /infantil|mirim|crianca/.test(text);
  return {
    kind: NAME_HINTS.find(([, pattern]) => pattern.test(text))?.[0] ?? byType[tipo_pontuacao ?? ''] ?? null,
    start: LONG_RACE.test(text) && !SWIMMING.test(text) ? 'single' : 'lanes',
    lanes: SWIMMING.test(text) ? 6 : 8,
    hasFinal: !SWIMMING.test(text),
    attempts: 3,
    extraAttempts: 0,
    maxDistance: MAX_DISTANCES.find(([pattern]) => pattern.test(text))?.[1] ?? '100',
    rounds: 6,
    shots: isForKids ? 3 : 6,
    shotValue: '10',
    criteria: getCriteriaOptions(nome).slice(0, START_WITH).map(label => ({ label, weight: 1 })),
    scale: '0-10',
    gameResult: /xadrez|\bdama/.test(text) ? 'points' : 'wins',
  };
}

/** As respostas que geraram estas regras, ou nulo quando elas foram montadas à mão */
export function readAnswers(fields: CampoModelo[], suggested: TemplateAnswers): TemplateAnswers | null {
  const visible = getScoringFields(fields);
  const result = visible.find(({ metadados }) => metadados?.modelo);
  const kind = result?.metadados?.modelo;
  if (!result || !kind) return null;

  const answers = { ...suggested, kind };
  const parts = getCalculation(visible)?.parts ?? [];
  const limits = parts[0]?.metadados ?? {};
  const toText = (value: number | undefined, fallback: string) => value === undefined ? fallback : String(value).replace('.', ',');
  if (kind === 'race') {
    const heats = getHeatSettings(fields);
    return {
      ...answers,
      start: !heats.enabled ? 'single' : heats.lanes ? 'lanes' : 'heats',
      lanes: heats.lanes || answers.lanes,
      hasFinal: heats.enabled ? heats.allowsFinal : answers.hasFinal,
    };
  }
  if (kind === 'games') return { ...answers, gameResult: result.metadados!.decide ?? answers.gameResult };
  // Alguém tirou as partes no ajuste campo por campo
  if (parts.length === 0) return null;
  if (kind === 'attempts') {
    const extraAttempts = parts.filter(({ metadados }) => metadados?.final).length;
    return { ...answers, attempts: parts.length - extraAttempts, extraAttempts, maxDistance: toText(limits.max, answers.maxDistance) };
  }
  if (kind === 'rounds') {
    const shots = result.metadados!.tiros ?? answers.shots;
    return { ...answers, rounds: parts.length, shots, shotValue: toText(limits.max && limits.max / shots, answers.shotValue) };
  }
  return {
    ...answers,
    criteria: parts.map(({ rotulo_campo: label, metadados }) => ({ label, weight: metadados?.peso ?? 1 })),
    scale: `${toText(limits.min, '0')}-${toText(limits.max, '10')}`,
  };
}

export const GAME_LABELS: Record<GameResult, string> = { wins: 'Vitórias', points: 'Pontos', match: 'Placar' };

interface Sheet {
  resultType: ResultType;
  main: { label: string; extras: TemplateMetadata };
  parts?: Partial<FormField>[];
  heats?: Pick<ModelForm, 'usesHeats' | 'lanes' | 'allowsFinal'>;
}

const count = <T>(length: number, create: (number: number) => T) => Array.from({ length }, (_, index) => create(index + 1));

function getSheet(answers: TemplateAnswers): Sheet {
  switch (answers.kind!) {
    case 'race':
      return {
        resultType: 'tempo',
        main: { label: 'Tempo', extras: { modelo: 'race' } },
        heats: {
          usesHeats: answers.start !== 'single',
          lanes: answers.start === 'lanes' ? String(answers.lanes) : '',
          allowsFinal: answers.start !== 'single' && answers.hasFinal,
        },
      };
    case 'attempts':
      return {
        resultType: 'distancia',
        main: { label: 'Melhor marca', extras: { modelo: 'attempts', calculo: 'maior' } },
        parts: count(answers.attempts + answers.extraAttempts, number => {
          const isFinal = number > answers.attempts;
          return {
            key: `tentativa_${number}`,
            label: `${number}ª tentativa${isFinal ? ' (final)' : ''}`,
            type: 'text',
            max: answers.maxDistance,
            extras: { parte: true, formato_resultado: 'distancia', ...(isFinal && { final: true }) },
          };
        }),
      };
    case 'rounds':
      return {
        resultType: 'pontos',
        main: { label: 'Total de pontos', extras: { modelo: 'rounds', calculo: 'soma', tiros: answers.shots } },
        parts: count(answers.rounds, number => ({
          key: `serie_${number}`,
          label: `${number}ª série`,
          type: 'number',
          min: '0',
          max: String(getRoundMax(answers)).replace('.', ','),
          extras: { parte: true },
        })),
      };
    case 'criteria': {
      const [min, max] = answers.scale.split('-');
      return {
        resultType: 'pontos',
        main: { label: 'Nota final', extras: { modelo: 'criteria', calculo: 'media' } },
        parts: answers.criteria.map(({ label, weight }) => ({
          label, type: 'number', required: true, min, max, extras: { parte: true, peso: weight },
        })),
      };
    }
    case 'games':
      return {
        resultType: 'pontos',
        main: { label: GAME_LABELS[answers.gameResult], extras: { modelo: 'games', decide: answers.gameResult } },
      };
  }
}

export const getRoundMax = ({ shots, shotValue }: TemplateAnswers) => Math.round(shots * (parseDecimal(shotValue) ?? 0) * 100) / 100;

/** As respostas no formato da tela de campos. Aproveita os campos que já existem, para não perder nota lançada. */
export function toTemplateForm(answers: TemplateAnswers, fields: CampoModelo[]): ModelForm {
  const { resultType, main, parts = [], heats } = getSheet(answers);
  const saved = toForm(fields);
  const previous = saved.resultType === resultType ? saved : changeResultType(saved, resultType);
  const previousMain = previous.fields.find(({ uid }) => uid === previous.mainUid)!;
  const others = previous.fields.filter(field => field !== previousMain);

  const mainField = createField({ ...main, source: previousMain.source, type: 'text', required: !main.extras.calculo });
  const partFields = parts.map(part => createField({
    ...part,
    source: others.find(({ source, label }) => part.key ? source?.chave_campo === part.key : normalizeText(label) === normalizeText(part.label))?.source,
  }));
  return {
    resultType,
    lowerWins: false,
    usesHeats: false,
    lanes: '',
    allowsFinal: false,
    ...heats,
    mainUid: mainField.uid,
    fields: [mainField, ...partFields],
  };
}

/** O que está na ficha de hoje e não faz parte do modelo escolhido */
export function getDroppedLabels(form: ModelForm, fields: CampoModelo[]): string[] {
  const kept = form.fields.map(({ source }) => source?.id);
  return getScoringFields(fields).filter(({ id }) => !kept.includes(id)).map(({ rotulo_campo: label }) => label);
}
