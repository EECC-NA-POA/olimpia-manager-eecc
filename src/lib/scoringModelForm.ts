import type { CampoModelo } from '@/types/dynamicScoring';
import type { ModelFieldRow } from './api/scoringModels';
import { createFieldKey, DEFAULT_HEAT_KEY, getHeatSettings, isHeatKey, isInternalField, parseDecimal } from './scoring';

export type ResultType = 'tempo' | 'distancia' | 'pontos';

export interface FormField {
  /** Só para a tela: campo novo ainda não tem id */
  uid: string;
  source?: CampoModelo;
  label: string;
  type: string;
  required: boolean;
  min: string;
  max: string;
  /** Uma opção por linha */
  options: string;
}

export interface ModelForm {
  resultType: ResultType;
  lowerWins: boolean;
  usesHeats: boolean;
  lanes: string;
  allowsFinal: boolean;
  /** O resultado que decide a prova. Sempre existe e é o primeiro a ser conferido. */
  mainUid: string;
  fields: FormField[];
}

const MAIN_KEY = 'resultado';

let lastUid = 0;
export const createField = (overrides: Partial<FormField> = {}): FormField => ({
  uid: `novo-${lastUid += 1}`, label: '', type: 'number', required: false, min: '', max: '', options: '', ...overrides,
});
const createMainField = () => createField({ label: 'Resultado', type: 'text', required: true });

const toText = (value: unknown) => typeof value === 'number' ? String(value).replace('.', ',') : '';

const toFormField = (source: CampoModelo): FormField => createField({
  source,
  label: source.rotulo_campo,
  type: source.tipo_input,
  required: source.obrigatorio,
  min: toText(source.metadados?.min),
  max: toText(source.metadados?.max),
  options: source.metadados?.opcoes?.join('\n') ?? '',
});

const isOption = ({ chave_campo: key }: CampoModelo) => ['baterias', 'pontuacao'].includes(key);

export function toForm(modelFields: CampoModelo[]): ModelForm {
  const rule: Record<string, any> = modelFields.find(({ chave_campo: key }) => key === 'pontuacao')?.metadados ?? {};
  const visible = modelFields.filter(field => !isOption(field) && !isInternalField(field) && !isHeatKey(field.chave_campo));
  const savedType = [rule.regra_tipo, visible.find(({ chave_campo: key }) => key === MAIN_KEY)?.metadados?.formato_resultado]
    .find(type => ['tempo', 'distancia', 'pontos'].includes(type));
  const resultType: ResultType = savedType ?? 'pontos';

  const fields = visible.map(toFormField);
  // Modelo antigo pode ter o resultado em um campo com o nome do tipo
  const main = fields.find(({ source }) => source!.chave_campo === MAIN_KEY)
    ?? fields.find(({ source }) => source!.chave_campo === resultType)
    ?? createMainField();
  const heats = getHeatSettings(modelFields);
  return {
    resultType,
    // Sem tipo de cálculo, a ordem é só o valor inicial da tela antiga
    lowerWins: resultType === 'pontos' && !!rule.tipo_calculo && rule.ordem_calculo === 'asc',
    usesHeats: heats.enabled,
    lanes: heats.lanes ? String(heats.lanes) : '',
    allowsFinal: heats.allowsFinal,
    mainUid: main.uid,
    fields: fields.includes(main) ? fields : [main, ...fields],
  };
}

/** Trocar o tipo troca o resultado: o campo do tipo antigo não pode ficar sobrando e obrigatório */
export function changeResultType(form: ModelForm, resultType: ResultType): ModelForm {
  const main = form.fields.find(({ uid }) => uid === form.mainUid)!;
  const next = { ...form, resultType, lowerWins: false };
  if (!main.source || main.source.chave_campo === MAIN_KEY) {
    return { ...next, fields: form.fields.map(field => field === main ? { ...field, min: '', max: '' } : field) };
  }
  const created = createMainField();
  return { ...next, mainUid: created.uid, fields: form.fields.map(field => field === main ? created : field) };
}

const parseOptions = (options: string) => [...new Set(options.split('\n').map(option => option.trim()).filter(Boolean))];
export const hasLimits = (form: ModelForm, field: FormField) =>
  field.uid === form.mainUid ? form.resultType !== 'tempo' : ['number', 'integer'].includes(field.type);

export function getFieldError(form: ModelForm, field: FormField): string | null {
  if (!field.label.trim()) return 'Escreva o nome do campo.';
  if (form.fields.some(other => other !== field && other.label.trim().toLowerCase() === field.label.trim().toLowerCase())) {
    return 'Já existe um campo com este nome.';
  }
  if (field.uid !== form.mainUid && field.type === 'select' && parseOptions(field.options).length < 2) return 'Escreva pelo menos duas opções, uma em cada linha.';
  if (hasLimits(form, field)) {
    const [min, max] = [field.min, field.max].map(text => text.trim() ? parseDecimal(text) : undefined);
    if (min === null || max === null) return 'Nos limites, digite só o número. Exemplo: 10.';
    if (min !== undefined && max !== undefined && min > max) return 'O menor valor está acima do maior.';
  }
  return null;
}

export const getLanesError = ({ usesHeats, lanes }: ModelForm) =>
  usesHeats && lanes.trim() && !(/^\d+$/.test(lanes.trim()) && Number(lanes) <= 20) ? 'Use um número de 0 a 20.' : null;

/** O que vai para o banco. Só chamar sem erro nos campos. */
export function toRows(form: ModelForm, modelFields: CampoModelo[]): ModelFieldRow[] {
  const usedKeys = modelFields.map(({ chave_campo: key }) => key);
  const rows = form.fields.map((field, index): ModelFieldRow => {
    const isMain = field.uid === form.mainUid;
    const { min: _min, max: _max, opcoes: _options, ...kept } = field.source?.metadados ?? {};
    const isRetyped = !!field.source && field.source.tipo_input !== field.type;
    if (isRetyped && !isMain) delete kept.formato_resultado;
    // Exemplo do tipo antigo confundiria o juiz
    if (isRetyped || (isMain && kept.formato_resultado !== form.resultType)) delete kept.placeholder;

    let key = field.source?.chave_campo;
    if (!key) {
      key = isMain ? MAIN_KEY : createFieldKey(field.label, [...usedKeys, MAIN_KEY]);
      usedKeys.push(key);
    }
    const [min, max] = hasLimits(form, field) ? [field.min, field.max].map(text => text.trim() ? parseDecimal(text)! : undefined) : [];
    return {
      id: field.source?.id,
      chave_campo: key,
      rotulo_campo: field.label.trim(),
      tipo_input: field.type as CampoModelo['tipo_input'],
      obrigatorio: field.required,
      ordem_exibicao: index + 1,
      metadados: {
        ...kept,
        ...(isMain && { formato_resultado: form.resultType }),
        ...(min !== undefined && { min }),
        ...(max !== undefined && { max }),
        ...(!isMain && field.type === 'select' && { opcoes: parseOptions(field.options) }),
      },
    };
  });

  const find = (matches: (key: string) => boolean) => modelFields.find(({ chave_campo: key }) => matches(key));
  const heatField = find(isHeatKey);
  const heats = find(key => key === 'baterias');
  const rule = find(key => key === 'pontuacao');
  const mainKey = rows[form.fields.findIndex(({ uid }) => uid === form.mainUid)].chave_campo;
  return [
    ...rows,
    ...(form.usesHeats ? [{
      id: heatField?.id,
      chave_campo: heatField?.chave_campo ?? DEFAULT_HEAT_KEY,
      rotulo_campo: 'Bateria',
      tipo_input: 'integer' as const,
      obrigatorio: true,
      ordem_exibicao: 0,
      metadados: heatField?.metadados ?? { min: 1, max: 999 },
    }] : []),
    {
      id: heats?.id,
      chave_campo: 'baterias',
      rotulo_campo: 'Usar Baterias',
      tipo_input: 'checkbox',
      obrigatorio: false,
      ordem_exibicao: 1000,
      metadados: { ...heats?.metadados, baterias: form.usesHeats, num_raias: Number(form.lanes) || 0, permite_final: form.usesHeats && form.allowsFinal },
    },
    {
      id: rule?.id,
      chave_campo: 'pontuacao',
      rotulo_campo: 'Configuração de Pontuação',
      tipo_input: 'config',
      obrigatorio: true,
      ordem_exibicao: 1001,
      metadados: {
        contexto: 'modalidade',
        ...rule?.metadados,
        regra_tipo: form.resultType,
        formato_resultado: form.resultType,
        tipo_calculo: rule?.metadados?.tipo_calculo || 'colocacao_final',
        campo_referencia: mainKey,
        ordem_calculo: form.resultType === 'tempo' || (form.resultType === 'pontos' && form.lowerWins) ? 'asc' : 'desc',
      },
    },
  ];
}

/** Regras copiadas de outra modalidade: vão sem o id, para nascerem ou trocarem as de lá */
export const toCopiedRows = (modelFields: CampoModelo[]): ModelFieldRow[] =>
  modelFields.filter(field => !isInternalField(field)).map(({ chave_campo, rotulo_campo, tipo_input, obrigatorio, ordem_exibicao, metadados }) => ({
    chave_campo, rotulo_campo, tipo_input, obrigatorio, ordem_exibicao, metadados,
  }));
