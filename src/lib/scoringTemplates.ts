import type { CampoModelo } from '@/types/dynamicScoring';
import { getCalculation, getFieldFormat, getScoringFields, getTimeField } from './scoring';
import { changeResultType, createField, type ModelForm, type TemplateMetadata, toForm } from './scoringModelForm';
import { attempts, type AttemptAnswers } from './templates/attempts';
import { chess, type ChessAnswers } from './templates/chess';
import { criteria, type CriteriaAnswers } from './templates/criteria';
import { type GameAnswers, games } from './templates/games';
import { height, type HeightAnswers } from './templates/height';
import { race, type RaceAnswers } from './templates/race';
import { type RoundAnswers, rounds } from './templates/rounds';
import type { Template } from './templates/template';
import { normalizeText } from './text';
import { guessVenue, type Venue } from './venues';

/** Os jeitos de ganhar uma modalidade. Cada um já sabe o que o juiz preenche. */
export type TemplateKind = NonNullable<TemplateMetadata['modelo']>;

/** Um arquivo por jeito de ganhar, em `src/lib/templates` */
const TEMPLATES: Record<TemplateKind, Template<any>> = { race, attempts, height, rounds, criteria, games, chess };

interface CommonAnswers {
  kind: TemplateKind | null;
  /** Nulo quando o nome não diz e ninguém respondeu */
  venue: Venue | null;
}

export type TemplateAnswers = CommonAnswers & RaceAnswers & AttemptAnswers & HeightAnswers & RoundAnswers & CriteriaAnswers & GameAnswers & ChessAnswers;

export interface ModalityHints {
  nome: string;
  tipo_pontuacao: string | null;
  faixa_etaria: string | null;
}

/** Na ordem: "Lançamento de dardo" é lançamento antes de ser tiro, "Tênis de mesa" é jogo, "Natação damas" é natação */
const NAME_HINTS: [TemplateKind, RegExp][] = [
  ['chess', /xadrez/],
  ['criteria', /poesia|poema|declama|recital|danca|coreografia|oratoria|music|canto|coral|teatro|ginastica|katas?\b|literari|redacao|conto|contacao|cronica|desenho|pintura|escultura|foto|artes (plasticas|visuais)|artistic|ornamenta|sincronizad|carta aberta|escrita de cartas?/],
  // "Arremesso de bocha" pode ser o jogo ou a distância: a tela pergunta
  ['games', /vol[ei]i|futsal|futebol|beach.?soccer|basquet|handebol|queimada|cabo de guerra|tenn?is|ping|badminton|peteca|^(?!.*(lancamento|arremesso)).*bocha|sinuca|bilhar|snooker|domino|truco|queda de braco|braco de ferro|\bluta|judo|[ck]arate|taekwondo|jiu.?jitsu|wrestling|greco|\bsumo\b|rugby|hoquei|pebolim|\btoto\b/],
  ['rounds', /\barco|flecha|\btiro|carabina|pistola|boliche|argola|\balvos?\b/],
  ['height', /\baltura\b|salto.*\bvara\b/],
  ['attempts', /salto|dardo|\bpeso|\bdisco|martelo|pelota|^(?!.*bocha).*(lancamento|arremesso)/],
  // "Livre" só é nado com a distância da piscina: "Tema livre" e "Apresentação livre" não são
  ['race', /corrida|\brasos?\b|revezamento|maratona|rustica|milha|trilha|caminhada|marcha|cicl|\bbike|\bbici|\bpedal|metros|\bkm\b|\d\s*x\s*\d{2,}|\b\d{2,5}\s*m\b|natacao|nado|travessia|aguas abertas|^(?!.*\blance)(?=.*(^|\D)(25|50|100|200|400|800|1500)(\D|$)).*\blivre\b|borboleta|medley|crawl|costas|\bpeito\b|estilo livre/],
  // Depois da corrida: "Corrida da Canastra" é corrida
  ['games', /canastra|\bburaco\b|baralho|\bescova\b|\btranca\b|\bpontinho\b|(jogos?|torneio|campeonato|disputa) de cartas|^cartas( em (dupla|trio)s?)?$/],
  // Por último e só no começo do nome: "Damas 100 m" e "Escalada damas" são provas de mulheres
  ['chess', /^((jogos?|torneio|campeonato) de )?damas?\b/],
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

export const getMainField = (fields: CampoModelo[]) => getScoringFields(fields).find(({ metadados }) => metadados?.modelo);

/** O jeito de ganhar pelas regras gravadas, também quando foram montadas campo por campo */
export function getRulesKind(fields: CampoModelo[]): TemplateKind | null {
  const visible = getScoringFields(fields);
  const saved = getMainField(fields)?.metadados?.modelo;
  if (saved) return saved;
  const calculation = getCalculation(visible);
  if (calculation?.type === 'maior' && getFieldFormat(calculation.result) === 'distancia') return 'attempts';
  return getTimeField(fields) ? 'race' : null;
}

/** O lugar da prova nas regras gravadas. Regra antiga não diz. */
export const getSavedVenue = (fields: CampoModelo[]) => getMainField(fields)?.metadados?.local as Venue | undefined;

/** As respostas que geraram as regras desta modalidade, ou nulo quando elas foram montadas à mão */
export function readAnswers(modality: ModalityHints, fields: CampoModelo[]): TemplateAnswers | null {
  const result = getMainField(fields);
  const kind = result?.metadados?.modelo;
  const suggested = suggestAnswers(modality);
  const answers = kind && TEMPLATES[kind]?.read({ fields, result: result!, parts: getCalculation(getScoringFields(fields))?.parts ?? [] }, suggested);
  return answers ? { ...suggested, ...answers, kind, venue: getSavedVenue(fields) ?? guessVenue(modality.nome, kind) } : null;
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
    // O sistema tira o resultado das tentativas ou das alturas. Quem não passou nenhuma fica sem ele.
    required: !main.extras.calculo && !main.extras.barra,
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
