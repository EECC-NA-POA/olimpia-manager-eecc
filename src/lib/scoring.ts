import type { CampoModelo } from '@/types/dynamicScoring';

/** Número com que a bateria final é gravada */
export const FINAL_HEAT = 999;
export const DEFAULT_HEAT_KEY = 'bateria';

const HEAT_KEYS = [DEFAULT_HEAT_KEY, 'numero_bateria'];
const SETTING_KEYS = ['baterias', 'usar_baterias', 'pontuacao', 'configuracao_pontuacao'];
/** Colocação calculada não é digitada por ninguém */
const NOT_TYPED = ['checkbox', 'config', 'configuration', 'calculated'];

export const isHeatKey = (key: string) => HEAT_KEYS.includes(key.toLowerCase());

/** Antes de 12/2026 a final era gravada como "Final" ou 0 */
export function parseHeat(text: string | number | null | undefined): number | null {
  if (text === null || text === undefined || text === '') return null;
  if (String(text).toLowerCase() === 'final') return FINAL_HEAT;
  const heat = Number(text);
  if (!Number.isInteger(heat) || heat < 0) return null;
  return heat === 0 ? FINAL_HEAT : heat;
}

export const getHeatLabel = (heat: number) => heat === FINAL_HEAT ? 'Bateria final' : `Bateria ${heat}`;

export type ScoringField = Pick<CampoModelo, 'chave_campo' | 'rotulo_campo' | 'tipo_input' | 'obrigatorio' | 'metadados'>;

/** Campos que o juiz preenche: sem os de configuração do modelo e sem a bateria, que a tela já sabe */
export const getScoringFields = <T extends ScoringField>(fields: T[]): T[] =>
  fields.filter(({ chave_campo: key, tipo_input: type }) =>
    !NOT_TYPED.includes(type) && !SETTING_KEYS.includes(key.toLowerCase()) && !isHeatKey(key)
  );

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

type ResultFormat = 'tempo' | 'distancia' | 'pontos';
export type FieldFormat = ResultFormat | 'number' | 'integer' | 'select' | 'text';

export function getFieldFormat({ chave_campo: key, tipo_input: type, metadados }: ScoringField): FieldFormat {
  const format = metadados?.formato_resultado;
  // Todo campo criado na configuração recebe um formato, até os de número comum
  if (format && (type === 'text' || key === 'resultado' || key === format)) return format;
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
function parseDecimal(text: string): number | null {
  const clean = text.trim();
  return /^-?\d+([.,]\d+)?$/.test(clean) ? Number(clean.replace(',', '.')) : null;
}

const toText = (value: number) => String(value).replace('.', ',');

/** "1:02,5", "00:12.500" ou só os segundos → milissegundos */
export function parseTime(text: string): number | null {
  const match = text.trim().replace(/^(\d+):$/, '$1:0').match(/^(?:(\d*):)?(\d+)(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const minutes = Number(match[1] || 0);
  const seconds = Number(match[2]);
  if (minutes > 0 && seconds > 59) return null;
  return (minutes * 60 + seconds) * 1000 + Number((match[3] ?? '').padEnd(3, '0'));
}

/** Milissegundos → "01:02.500" */
export function formatTime(milliseconds: number): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(Math.floor(milliseconds / 60000), 2)}:${pad(Math.floor(milliseconds / 1000) % 60, 2)}.${pad(milliseconds % 1000, 3)}`;
}

const parseSavedNumber = (saved: string) => parseDecimal(saved.replace(/\s*m$/i, ''));

/** Texto gravado → texto para editar */
export function toInputText(field: ScoringField, saved: string): string {
  const format = getFieldFormat(field);
  if (format === 'tempo') {
    const time = parseTime(saved);
    return time === null ? '' : `${Math.floor(time / 60000)}:${toText((time % 60000) / 1000)}`;
  }
  if (format === 'select' || format === 'text') return saved;
  const value = parseSavedNumber(saved);
  return value === null ? '' : toText(value);
}

type ParsedField = { error: string } | { value: FieldValue | null };

/** Confere o que foi digitado. `value` nulo é campo opcional em branco. */
export function parseField(field: ScoringField, input: string): ParsedField {
  const text = input.trim();
  if (!text) return field.obrigatorio ? { error: 'Preencha este campo.' } : { value: null };

  const format = getFieldFormat(field);
  // A coluna do valor é numérica: texto e opção vão só no texto
  if (format === 'text' || format === 'select') return { value: { value: 0, text } };

  if (format === 'tempo') {
    const time = parseTime(text);
    return time === null
      ? { error: 'Confira o tempo. Os segundos vão até 59, com até 3 casas depois da vírgula.' }
      : { value: { value: time, text: formatTime(time) } };
  }

  const value = parseDecimal(text);
  if (value === null) return { error: 'Digite só o número. Exemplo: 12,5.' };
  if (format === 'integer' && !Number.isInteger(value)) return { error: 'Digite um número inteiro, sem vírgula.' };
  if (format === 'distancia' || format === 'pontos') {
    if (value < 0) return { error: 'O resultado não pode ser negativo.' };
    if (countDecimals(text) > 2) return { error: 'Use no máximo 2 casas depois da vírgula.' };
  }
  const { min, max } = field.metadados ?? {};
  if (typeof min === 'number' && value < min) return { error: `O menor valor aceito é ${toText(min)}.` };
  if (typeof max === 'number' && value > max) return { error: `O maior valor aceito é ${toText(max)}.` };

  return { value: { value, text: format === 'distancia' ? `${value.toFixed(2).replace('.', ',')} m` : toText(value) } };
}

/** O que foi lançado, sempre no mesmo formato. Nota antiga que não dá para ler aparece como foi gravada. */
export function formatSaved(field: ScoringField, saved: string): string {
  const parsed = parseField(field, toInputText(field, saved));
  return ('value' in parsed && parsed.value?.text) || saved;
}

interface PlacementRule {
  key: string;
  isTime: boolean;
  order: 'asc' | 'desc';
}

/** Como a modalidade ordena os resultados. Nulo quando a configuração não deixa claro. */
export function getPlacementRule(fields: CampoModelo[]): PlacementRule | null {
  const settings = (fields.find(({ tipo_input: type }) => type === 'calculated')
    ?? fields.find(({ chave_campo: key }) => key === 'pontuacao'))?.metadados;
  const numeric = getScoringFields(fields).filter(field => !['text', 'select'].includes(getFieldFormat(field)));
  const field = numeric.find(({ chave_campo: key }) => key === settings?.campo_referencia)
    ?? numeric.find(({ chave_campo: key }) => key === 'resultado')
    ?? (numeric.length === 1 ? numeric[0] : undefined);
  if (!field) return null;

  const format = getFieldFormat(field);
  const isTime = format === 'tempo';
  // Sem tipo de cálculo a ordem gravada é só o valor inicial da tela, não uma escolha
  const order = (settings?.tipo_calculo && settings.ordem_calculo)
    || (isTime ? 'asc' : format === 'distancia' || format === 'pontos' ? 'desc' : null);
  return order && { key: field.chave_campo, isTime, order };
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
