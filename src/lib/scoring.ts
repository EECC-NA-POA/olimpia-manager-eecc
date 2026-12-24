import type { CampoModelo } from '@/types/dynamicScoring';
import { bit, t, tSaved } from '@/i18n/t';

/** Número com que a bateria final é gravada */
export const FINAL_HEAT = 999;
export const DEFAULT_HEAT_KEY = 'bateria';

/** Por que não houve resultado. Fica no lugar dele, nunca um zero. */
export const SITUATION_KEY = 'sem_resultado';
export const MISSED = 'Não compareceu';
export const DISQUALIFIED = 'Desclassificado';
export const STOPPED = 'Não terminou';
export const SITUATIONS = [MISSED, STOPPED, 'Sem marca válida', DISQUALIFIED];

/** Gravado quando o juiz confere: até lá, o resultado do atleta é provisório */
export const CONFIRMED_KEY = 'conferida';

/** Em que raia a pessoa correu */
export const LANE_KEY = 'raia';

/** Em que ordem a pessoa chegou na prova e na onda dela. Só a organização usa, para desempatar. */
export const POSITION_KEY = 'posicao_chegada';

/** Campo das regras em que a organização guarda quem vai em qual lugar. A tela de regras não mexe nele. */
export const PLAN_KEY = 'sorteio';

/**
 * A final fica na mesma nota da pessoa, em campos que começam assim: o banco pode
 * aceitar uma nota só por pessoa. `createFieldKey` nunca gera dois sublinhados seguidos.
 */
export const FINAL_PREFIX = 'final__';

/** Salto em altura: cada altura é um campo da nota, com os centímetros na chave. `altura_110` guarda "XO". */
export const getHeightKey = (centimeters: number) => `altura_${centimeters}`;
export const parseHeightKey = (key: string) => Number(key.match(/^altura_(\d+)$/)?.[1] ?? 0) || null;

const HEAT_KEYS = [DEFAULT_HEAT_KEY, 'numero_bateria'];
const SETTING_KEYS = ['baterias', 'usar_baterias', 'pontuacao', 'configuracao_pontuacao', PLAN_KEY, CONFIRMED_KEY];
/** Colocação calculada não é digitada por ninguém */
const NOT_TYPED = ['checkbox', 'config', 'configuration', 'calculated'];

const OPTION_KEYS = ['baterias', 'pontuacao'];

/** Regra gravada em campo próprio, que a tela de regras não mostra e não pode apagar */
export const isInternalField = ({ chave_campo: key, tipo_input: type }: Pick<CampoModelo, 'chave_campo' | 'tipo_input'>) =>
  !OPTION_KEYS.includes(key) && ['config', 'configuration', 'calculated'].includes(type);

export const isHeatKey = (key: string) => HEAT_KEYS.includes(key.toLowerCase());

/** Antes de 12/2026 a final era gravada como "Final" ou 0 */
export function parseHeat(text: string | number | null | undefined): number | null {
  if (text === null || text === undefined || text === '') return null;
  if (String(text).toLowerCase() === 'final') return FINAL_HEAT;
  const heat = Number(text);
  if (!Number.isInteger(heat) || heat < 0) return null;
  return heat === 0 ? FINAL_HEAT : heat;
}

/** Com "jurado2__" na frente e "_10" atrás, a chave ainda cabe em 50 letras */
const MAX_KEY = 36;

/** Nome interno de um campo novo, tirado do que a organização escreveu, sem repetir os que já existem */
export function createFieldKey(label: string, usedKeys: string[]): string {
  const slug = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_/, '').slice(0, MAX_KEY).replace(/_$/, '');
  const taken = [...usedKeys, ...SETTING_KEYS, ...HEAT_KEYS, SITUATION_KEY, LANE_KEY, POSITION_KEY];
  const base = slug || 'campo';
  let key = base;
  for (let number = 2; taken.includes(key); number += 1) key = `${base}_${number}`;
  return key;
}

export type ScoringField = Pick<CampoModelo, 'chave_campo' | 'rotulo_campo' | 'tipo_input' | 'obrigatorio' | 'metadados'>;

/** Colocação antiga pode ter ficado gravada na nota mesmo depois de sair do modelo. "Composição" não é posição. */
const PLACEMENT_KEY = /coloca|(^|[^m])posi[cç]|classifica|rank/i;

/**
 * O atleta vê o próprio resultado, nunca a colocação nem o que é da configuração.
 * O que entra na conta da nota aparece sempre, também o critério "Posicionamento".
 */
export const isHiddenFromAthlete = (key: string, field?: Pick<CampoModelo, 'tipo_input' | 'metadados'>) =>
  !field?.metadados?.parte && (
    (field ? NOT_TYPED.includes(field.tipo_input) : key.includes('__'))
    || SETTING_KEYS.includes(key.toLowerCase()) || isHeatKey(key) || key === LANE_KEY || PLACEMENT_KEY.test(key)
  );

/** Campos que o juiz preenche: sem os de configuração do modelo e sem a bateria, que a tela já sabe */
export const getScoringFields = <T extends ScoringField>(fields: T[]): T[] =>
  fields.filter(({ chave_campo: key, tipo_input: type }) =>
    !NOT_TYPED.includes(type) && !SETTING_KEYS.includes(key.toLowerCase()) && !isHeatKey(key)
  );

/** A organização pediu mais do que o resultado e as partes dele, como "Faltas". A raia não conta: a tela da bateria já a sabe. */
export const hasExtraFields = (fields: ScoringField[], resultKey: string) =>
  getScoringFields(fields).some(({ chave_campo: key, metadados }) => key !== resultKey && key !== LANE_KEY && !metadados?.parte);

export function getHeatSettings(fields: ScoringField[]) {
  const setting = fields.find(({ chave_campo: key }) => key.toLowerCase() === 'baterias');
  return {
    // O campo existe em todo modelo, também quando a opção está desligada
    enabled: !!setting && setting.metadados?.baterias !== false,
    allowsFinal: setting?.metadados?.permite_final === true,
    lanes: setting?.metadados?.num_raias ?? 0,
    key: fields.find(({ chave_campo: key }) => isHeatKey(key))?.chave_campo ?? DEFAULT_HEAT_KEY,
  };
}

/** Tentativa sem medida. O texto é que vale: o número gravado é 0 e nunca entra na conta. */
export const FOUL: FieldValue = { value: 0, text: 'X' };
export const PASS: FieldValue = { value: 0, text: '-' };
const MISS_LABELS: Record<string, string> = { [FOUL.text]: t('Queimou'), [PASS.text]: t('Passou a vez') };
const isMiss = (text: string) => text.trim().toUpperCase() in MISS_LABELS;

type ResultFormat = 'tempo' | 'distancia' | 'pontos';
export type FieldFormat = ResultFormat | 'number' | 'integer' | 'select' | 'text';

const RESULT_KEY = /resultado|tempo|dist|marca|ponto|pontua/i;

export function getFieldFormat({ chave_campo: key, tipo_input: type, metadados }: ScoringField): FieldFormat {
  const format = metadados?.formato_resultado;
  // Até 12/2026 a configuração carimbava um formato em todo campo, até nos de texto livre
  if (format && (key === 'resultado' || key === format || metadados?.parte || (type === 'text' && RESULT_KEY.test(key)))) return format;
  if (type === 'select') return metadados?.opcoes?.length ? 'select' : 'text';
  return type === 'number' || type === 'integer' ? type : 'text';
}

/** O que vai para o banco: o número, para comparar, e o texto, para mostrar */
export interface FieldValue {
  value: number;
  text: string;
}

const countDecimals = (text: string) => text.split(/[.,]/)[1]?.length ?? 0;

/** Aceita vírgula ou ponto. Nulo quando não é um número. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim();
  return /^-?\d+([.,]\d+)?$/.test(clean) ? Number(clean.replace(',', '.')) : null;
}

const toText = (value: number | string) => String(value).replace('.', ',');

/** "1:02,5", "00:12.500" ou só os segundos → milissegundos */
export function parseTime(text: string): number | null {
  const match = text.trim().replace(/^(\d+):$/, '$1:0').match(/^(?:(\d*):)?(\d+)(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const minutes = Number(match[1] || 0);
  const seconds = Number(match[2]);
  if (minutes > 0 && seconds > 59) return null;
  return (minutes * 60 + seconds) * 1000 + Number((match[3] ?? '').padEnd(3, '0'));
}

const pad = (value: number, length = 2) => String(value).padStart(length, '0');
const getFraction = (milliseconds: number, decimals: number) => pad(milliseconds % 1000, 3).slice(0, decimals);

/** Milissegundos → "01:02.45", como fica no banco. As casas dizem com que precisão o tempo foi tomado. */
export function formatTime(milliseconds: number, decimals: number): string {
  const text = `${pad(Math.floor(milliseconds / 60000))}:${pad(Math.floor(milliseconds / 1000) % 60)}`;
  return decimals > 0 ? `${text}.${getFraction(milliseconds, decimals)}` : text;
}

/** Milissegundos → como as pessoas leem: "12,4 s", "1:02,45", "1:15:30" */
export function describeTime(milliseconds: number, decimals: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  const fraction = decimals > 0 ? `,${getFraction(milliseconds, decimals)}` : '';
  if (seconds < 60) return `${seconds}${fraction} s`;
  const minutes = Math.floor(seconds / 60);
  const start = minutes < 60 ? String(minutes) : `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`;
  return `${start}:${pad(seconds % 60)}${fraction}`;
}

/** Até 12/2026 todo tempo era gravado com 3 casas: ali os zeros do fim não querem dizer precisão */
export const getTimeDecimals = (text: string) => {
  const fraction = text.trim().split(/[.,]/)[1] ?? '';
  return fraction.length === 3 ? fraction.replace(/0+$/, '').length : fraction.length;
};

const parseSavedNumber = (saved: string) => parseDecimal(saved.replace(/\s*m$/i, ''));

/** Texto gravado → texto para editar */
export function toInputText(field: ScoringField, saved: string): string {
  if (field.metadados?.parte && isMiss(saved)) return saved;
  const format = getFieldFormat(field);
  if (format === 'tempo') {
    const time = parseTime(saved);
    return time === null ? '' : `${Math.floor(time / 60000)}:${toText(((time % 60000) / 1000).toFixed(getTimeDecimals(saved)))}`;
  }
  if (format === 'select' || format === 'text') return saved;
  const value = parseSavedNumber(saved);
  return value === null ? '' : toText(value);
}

type ParsedField = { error: string } | { value: FieldValue | null };

/** Nenhuma prova do sistema passa disso: 532 no lugar de 5,32 é vírgula esquecida */
const MAX_DISTANCE = 100;
const NO_ZERO = t('O resultado não pode ser zero. Se não houve resultado, escolha o motivo mais abaixo.');

/** Confere o que foi digitado. `value` nulo é campo opcional em branco. */
export function parseField(field: ScoringField, input: string): ParsedField {
  const text = input.trim();
  if (!text) return field.obrigatorio ? { error: t('Preencha este campo.') } : { value: null };

  const format = getFieldFormat(field);
  if (format === 'distancia' && field.metadados?.parte && isMiss(text)) return { value: { value: 0, text: text.toUpperCase() } };
  // A coluna do valor é numérica: texto e opção vão só no texto
  if (format === 'text' || format === 'select') return { value: { value: 0, text } };

  if (format === 'tempo') {
    const time = parseTime(text);
    // Só segundos, sem minutos: 3245 é 32,45 sem a vírgula, e não 54 minutos
    if (time === null || Number(text.split(':').at(-1)!.replace(',', '.')) >= 60) {
      return { error: t('Confira o tempo. Os segundos vão até 59, com até 3 casas depois da vírgula. Passou disso, use os minutos.') };
    }
    return time === 0 ? { error: NO_ZERO } : { value: { value: time, text: formatTime(time, getTimeDecimals(text)) } };
  }

  const value = parseDecimal(text);
  if (value === null) return { error: t('Digite só o número. Exemplo: 12,5.') };
  if (format === 'integer' && !Number.isInteger(value)) return { error: t('Digite um número inteiro, sem vírgula.') };
  if (format === 'distancia' || format === 'pontos') {
    if (value < 0) return { error: t('O resultado não pode ser negativo.') };
    if (countDecimals(text) > 2) return { error: t('Use no máximo 2 casas depois da vírgula.') };
  }
  const { min, max = format === 'distancia' ? MAX_DISTANCE : undefined } = field.metadados ?? {};
  if (format === 'distancia' && value === 0) return { error: NO_ZERO };
  if (typeof min === 'number' && value < min) return { error: t`O menor valor aceito é ${toText(min)}.` };
  if (typeof max === 'number' && value > max) {
    return { error: t`O maior valor aceito é ${toText(max)}.${format === 'distancia' && !/[.,]/.test(text) ? bit` Faltou a vírgula?` : bit``}` };
  }

  return { value: toResultValue(value, format === 'distancia') };
}

/** Para o computador, 15,9 dividido por 4 é 3,97499 ou 3,975 conforme a ordem da soma: notas iguais teriam médias diferentes */
const round = (value: number) => Math.round(Number((value * 100).toFixed(4))) / 100;
const toResultValue = (value: number, isDistance: boolean): FieldValue =>
  ({ value, text: isDistance ? `${value.toFixed(2).replace('.', ',')} m` : toText(value) });

/** Modalidade em que o juiz preenche as partes (tentativas, séries, critérios) e o sistema faz a conta */
export function getCalculation<T extends ScoringField>(fields: T[]) {
  const result = fields.find(({ metadados }) => metadados?.calculo);
  const parts = fields.filter(({ metadados }) => metadados?.parte);
  // Sem as partes não há o que calcular: o resultado volta a ser digitado
  return result && parts.length > 0 ? { result, parts, type: result.metadados!.calculo! } : null;
}

/** Nulo enquanto falta uma parte obrigatória ou nada foi preenchido */
export function calculateResult({ result, parts, type }: NonNullable<ReturnType<typeof getCalculation>>, values: Record<string, FieldValue | null>): FieldValue | null {
  const filled = parts.flatMap(part => {
    const saved = values[part.chave_campo];
    return saved && !isMiss(saved.text) ? [{ value: saved.value, weight: part.metadados?.peso ?? 1 }] : [];
  });
  const isMissing = parts.some(part => part.obrigatorio && !values[part.chave_campo]);
  if (filled.length === 0 || isMissing) return null;
  const add = (numbers: number[]) => numbers.reduce((sum, number) => sum + number, 0);
  const total = type === 'maior' ? Math.max(...filled.map(({ value }) => value))
    : type === 'soma' ? add(filled.map(({ value }) => value))
    : add(filled.map(({ value, weight }) => value * weight)) / add(filled.map(({ weight }) => weight));
  return toResultValue(round(total), getFieldFormat(result) === 'distancia');
}

/** Medida sem vírgula costuma ser esquecimento: 53 no lugar de 5,3. Vale perguntar antes de gravar. */
export const isMissingComma = (field: ScoringField, input: string) =>
  getFieldFormat(field) === 'distancia' && !!input.trim() && !/[.,]/.test(input) && !isMiss(input);

/** O juiz já conferiu esta nota? Mudar a nota depois volta para 0. */
export const isConfirmed = (values: Record<string, FieldValue>) => values[CONFIRMED_KEY]?.value === 1;
export const CONFIRMED: FieldValue = { value: 1, text: 'Sim' };
export const NOT_CONFIRMED: FieldValue = { value: 0, text: 'Não' };

/** O que foi lançado, sempre no mesmo formato. Nota antiga que não dá para ler aparece como foi gravada. */
export function formatSaved(field: ScoringField, saved: string): string {
  if (field.metadados?.parte && isMiss(saved)) {
    return getFieldFormat(field) === 'pontos' && saved.trim() === PASS.text ? t('Não fez') : MISS_LABELS[saved.trim().toUpperCase()];
  }
  if (getFieldFormat(field) === 'tempo') {
    const time = parseTime(saved);
    return time === null ? saved : describeTime(time, getTimeDecimals(saved));
  }
  const parsed = parseField(field, toInputText(field, saved));
  return ('value' in parsed && parsed.value?.text) || saved;
}

/** Separa a nota da bateria da nota da final, que mora na mesma linha do banco. Os campos da final saem sem o prefixo. */
export function splitFinal<T>(values: Record<string, T>): { prefix: string; values: Record<string, T> }[] {
  const isFinal = (key: string) => key.startsWith(FINAL_PREFIX);
  const entries = Object.entries(values);
  const regular = entries.filter(([key]) => !isFinal(key));
  const final = entries.filter(([key]) => isFinal(key)).map(([key, value]): [string, T] => [key.slice(FINAL_PREFIX.length), value]);
  return [
    ...(regular.length > 0 || final.length === 0 ? [{ prefix: '', values: Object.fromEntries(regular) }] : []),
    ...(final.length > 0 ? [{ prefix: FINAL_PREFIX, values: Object.fromEntries(final) }] : []),
  ];
}

/** O que mostrar de uma nota: os campos preenchidos, ou por que não houve resultado */
export function getShownValues<T extends ScoringField>(fields: T[], values: Record<string, FieldValue>) {
  const situation = values[SITUATION_KEY];
  return [
    ...(situation ? [{ key: SITUATION_KEY, label: t('Situação'), text: situation.text }] : []),
    ...fields.filter(({ chave_campo: key }) => values[key]).map(field => ({
      key: field.chave_campo,
      label: field.rotulo_campo,
      text: formatSaved(field, values[field.chave_campo].text),
    })),
    ...Object.entries(values)
      // No fim, "r" é quem parou de saltar
      .flatMap(([key, { text }]) => parseHeightKey(key) ? [{ key, label: `${(parseHeightKey(key)! / 100).toFixed(2).replace('.', ',')} m`, text: text.endsWith('r') ? t`${text.slice(0, -1)} parou`.trim() : text.trim() }] : [])
      .sort((a, b) => parseHeightKey(a.key)! - parseHeightKey(b.key)!),
  ];
}

export const summarizeScore = (fields: ScoringField[], values: Record<string, FieldValue>) =>
  getShownValues(fields, values).map(({ label, text }) => `${tSaved(label)}: ${tSaved(text)}`).join(', ');

interface PlacementRule {
  key: string;
  isTime: boolean;
  order: 'asc' | 'desc';
}

/** Como a modalidade ordena os resultados. Nulo quando a configuração não deixa claro. */
export function getPlacementRule(fields: CampoModelo[]): PlacementRule | null {
  const options = fields.filter(({ chave_campo: key, tipo_input: type }) => key === 'pontuacao' || type === 'calculated');
  const settings = (options.find(({ metadados }) => metadados?.tipo_calculo) ?? options[0])?.metadados;
  const numeric = getScoringFields(fields).filter(field => !['text', 'select'].includes(getFieldFormat(field)));
  const field = numeric.find(({ chave_campo: key }) => key === settings?.campo_referencia)
    ?? numeric.find(({ chave_campo: key }) => key === 'resultado')
    ?? (numeric.length === 1 ? numeric[0] : undefined);
  if (!field) return null;

  const format = getFieldFormat(field);
  const isTime = format === 'tempo';
  // Só em pontos há escolha: menor tempo e maior distância sempre ganham
  const order = isTime ? 'asc'
    : format === 'distancia' ? 'desc'
    // Sem tipo de cálculo a ordem gravada é só o valor inicial da tela antiga, não uma escolha
    : (settings?.tipo_calculo && settings.ordem_calculo) || (format === 'pontos' ? 'desc' : null);
  return order && { key: field.chave_campo, isTime, order };
}

/** O campo do tempo, nas provas em que o menor tempo ganha */
export function getTimeField<T extends CampoModelo>(fields: T[]): T | undefined {
  const rule = getPlacementRule(fields);
  return rule?.isTime ? fields.find(({ chave_campo: key }) => key === rule.key) : undefined;
}

/** O resultado da prova em poucas palavras. Nulo sem resultado: aí vale a situação. */
export function getResultText(fields: CampoModelo[], values: Record<string, FieldValue>): string | null {
  const key = getPlacementRule(fields)?.key;
  const field = fields.find(({ chave_campo }) => chave_campo === key);
  return field && values[field.chave_campo] && !values[SITUATION_KEY] ? formatSaved(field, values[field.chave_campo].text) : null;
}

/**
 * Colocação de cada um, com empate. Compara pelo texto gravado: até 12/2026 o
 * número de um tempo com menos de 3 casas ia errado para o banco.
 */
export function getPlacements(entries: { id: string; saved: FieldValue | undefined }[], { isTime, order }: PlacementRule): Map<string, number> {
  const results = entries.flatMap(({ id, saved }) =>
    saved ? [{ id, value: (isTime ? parseTime(saved.text) : parseSavedNumber(saved.text)) ?? saved.value }] : []
  );
  return new Map(results.map(({ id, value }) => [
    id,
    1 + results.filter(other => order === 'asc' ? other.value < value : other.value > value).length,
  ]));
}
