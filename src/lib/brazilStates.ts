import { normalizeText } from './text';
import { tAs } from '@/i18n/t';

export const STATES: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
  PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};

/** O estado é digitado à mão no evento e na sede: "RS", "rs" e "Rio Grande do Sul" são o mesmo */
const findState = (text: string | null | undefined) => {
  const typed = normalizeText(text);
  return Object.entries(STATES).find(([code, name]) => typed === code.toLowerCase() || typed === normalizeText(name));
};

export const getStateName = (text: string | null | undefined): string => findState(text)?.[1] ?? text?.trim() ?? '';

export const getStateCode = (text: string | null | undefined): string => findState(text)?.[0] ?? text?.trim() ?? '';

const FEMININE_STATES = ['Bahia', 'Paraíba'];
const MASCULINE_STATES = [
  'Acre', 'Amapá', 'Amazonas', 'Ceará', 'Distrito Federal', 'Espírito Santo', 'Maranhão', 'Pará', 'Paraná', 'Piauí',
  'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul', 'Tocantins',
];

/** "do Rio Grande do Sul", "da Bahia", "de Santa Catarina" */
export const ofState = (name: string) =>
  FEMININE_STATES.includes(name) ? tAs('estado')`da ${name}` : MASCULINE_STATES.includes(name) ? tAs('estado')`do ${name}` : tAs('estado')`de ${name}`;
