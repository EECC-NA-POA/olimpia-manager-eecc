import type { CampoModelo } from '@/types/dynamicScoring';
import { getCalculation, getFieldFormat, getScoringFields, getTimeField } from './scoring';
import { changeResultType, createField, type ModelForm, type TemplateMetadata, toForm } from './scoringModelForm';
import { attempts, type AttemptAnswers } from './templates/attempts';
import { criteria, type CriteriaAnswers } from './templates/criteria';
import { type GameAnswers, games } from './templates/games';
import { race, type RaceAnswers } from './templates/race';
import { type RoundAnswers, rounds } from './templates/rounds';
import type { Template } from './templates/template';
import { normalizeText } from './text';
import { guessVenue, type Venue } from './venues';

/** Os jeitos de ganhar uma modalidade. Cada um já sabe o que o juiz preenche. */
export type TemplateKind = NonNullable<TemplateMetadata['modelo']>;

/** Um arquivo por jeito de ganhar, em `src/lib/templates` */
const TEMPLATES: Record<TemplateKind, Template<any>> = { race, attempts, rounds, criteria, games };

interface CommonAnswers {
  kind: TemplateKind | null;
  /** Nulo quando o nome não diz e ninguém respondeu */
  venue: Venue | null;
}

export type TemplateAnswers = CommonAnswers & RaceAnswers & AttemptAnswers & RoundAnswers & CriteriaAnswers & GameAnswers;

export interface ModalityHints {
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
const KIND_BY_TYPE: Record<string, TemplateKind> = { tempo: 'race', distancia: 'attempts' };
const guessKind = (text: string, type: string | null) =>
  NAME_HINTS.find(([, pattern]) => pattern.test(text))?.[0] ?? KIND_BY_TYPE[type ?? ''] ?? null;

/** Respostas de partida, tiradas do nome da modalidade. A organização só confirma. */
export function suggestAnswers({ nome, tipo_pontuacao, faixa_etaria }: ModalityHints): TemplateAnswers {
  const text = normalizeText(nome);
  const hints = { text, isForKids: /infantil/i.test(faixa_etaria ?? '') || /infantil|mirim|crianca/.test(text) };
  const kind = guessKind(text, tipo_pontuacao);
  return Object.assign({ kind, venue: guessVenue(text, kind) }, ...Object.values(TEMPLATES).map(({ suggest }) => suggest(hints)));
}

/** O jeito de ganhar pelas regras gravadas, também quando foram montadas campo por campo */
export function getRulesKind(fields: CampoModelo[]): TemplateKind | null {
  const visible = getScoringFields(fields);
  const saved = visible.find(({ metadados }) => metadados?.modelo)?.metadados?.modelo;
  if (saved) return saved;
  const calculation = getCalculation(visible);
  if (calculation?.type === 'maior' && getFieldFormat(calculation.result) === 'distancia') return 'attempts';
  return getTimeField(fields) ? 'race' : null;
}

/** As respostas que geraram as regras desta modalidade, ou nulo quando elas foram montadas à mão */
export function readAnswers(modality: ModalityHints, fields: CampoModelo[]): TemplateAnswers | null {
  const visible = getScoringFields(fields);
  const result = visible.find(({ metadados }) => metadados?.modelo);
  const { modelo: kind, local: venue } = result?.metadados ?? {};
  const suggested = suggestAnswers(modality);
  const answers = kind && TEMPLATES[kind]?.read({ fields, result: result!, parts: getCalculation(visible)?.parts ?? [] }, suggested);
  return answers ? { ...suggested, ...answers, kind, venue: (venue as Venue | undefined) ?? guessVenue(modality.nome, kind) } : null;
}

/** O lugar da prova, para o desenho: pelas regras gravadas ou, sem elas, pelo nome */
export const getModalityVenue = (modality: ModalityHints, fields: CampoModelo[] = []) =>
  (readAnswers(modality, fields) ?? suggestAnswers(modality)).venue;

/** As respostas no formato da tela de campos. Aproveita os campos que já existem, para não perder nota lançada. */
export function toTemplateForm(answers: TemplateAnswers, fields: CampoModelo[]): ModelForm {
  const { resultType, main, parts = [], heats } = TEMPLATES[answers.kind!].getSheet(answers);
  const saved = toForm(fields);
  const previous = saved.resultType === resultType ? saved : changeResultType(saved, resultType);
  const previousMain = previous.fields.find(({ uid }) => uid === previous.mainUid)!;
  const others = previous.fields.filter(field => field !== previousMain);

  const mainField = createField({
    ...main,
    extras: { ...main.extras, ...(answers.venue && { local: answers.venue }) },
    source: previousMain.source,
    type: 'text',
    required: !main.extras.calculo,
  });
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
