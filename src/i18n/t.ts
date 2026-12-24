import { cloneElement, createElement, Fragment, isValidElement, type ReactNode } from 'react';
import { getDictionary } from './language';

let isStoring = false;
const getWords = () => isStoring ? null : getDictionary();

/**
 * O próprio texto em português é a chave: em português, tudo volta como está escrito, e o que
 * ainda não tem tradução também. Nunca usar no que vai para o banco ou é comparado com ele:
 * o que está gravado se traduz só na hora de mostrar.
 *
 *   t('Salvar')                                               chave: Salvar
 *   t`Faltam ${n} de ${total}`                                chave: Faltam {0} de {1}
 *   t`${n} ${n === 1 ? bit`nota` : bit`notas`}`           duas chaves: {0} nota, {0} notas
 *   rich`Toque em ${<b>{bit`Salvar`}</b>}, no fim da tela`  chave: Toque em <0>Salvar</0>, no fim da tela
 */
export function t(text: string): string;
export function t(strings: TemplateStringsArray, ...values: unknown[]): string;
export function t(text: string | TemplateStringsArray, ...values: unknown[]): string {
  const dictionary = getWords();
  if (typeof text === 'string') return dictionary?.[text] || text;
  if (!dictionary) return join(text, values);
  const { key, holes } = flatten(new Piece(text, values));
  return fill(dictionary[key] || key, holes);
}

/**
 * A mesma palavra com outro sentido, que em outro idioma pode ser outra palavra.
 *   tAs('verbo')`luta`    chave: luta (verbo)
 */
export const tAs = (sense: string) => (strings: TemplateStringsArray, ...values: unknown[]): string => {
  const dictionary = getWords();
  if (!dictionary) return join(strings, values);
  const { key, holes } = flatten(new Piece(strings, values));
  return fill(dictionary[`${key} (${sense})`] || dictionary[key] || key, holes);
};

/** "o jogo" e "a raia": em outro idioma a palavra pode ter outro gênero. O dicionário diz, com "m" ou "f", na chave "gênero de raia". */
export const masculine = (noun: string, inPortuguese = false): boolean => {
  const gender = getWords()?.[`gênero de ${noun}`];
  return gender ? gender === 'm' : inPortuguese;
};

/** Pedaço que muda de um caso para outro. Só dentro de `t` ou `rich`: a frase inteira é que se traduz. */
export function bit(strings: TemplateStringsArray, ...values: unknown[]): string {
  return (getWords() ? new Piece(strings, values) : show(strings, values)) as string;
}

/** Frase com negrito, link ou outra marca no meio */
export function rich(strings: TemplateStringsArray, ...values: unknown[]): ReactNode {
  const dictionary = getWords();
  if (!dictionary) return show(strings, values);
  const { key, holes, marks } = flatten(new Piece(strings, values));
  const build = (text: string): ReactNode[] => text.split(/(<(\d+)>.*?<\/\2>)/).flatMap((part, index, parts) => {
    if (index % 3 === 2) return [];
    if (index % 3 === 1) return [cloneElement(marks[Number(parts[index + 1])], undefined, ...build(part.replace(/^<\d+>|<\/\d+>$/g, '')))];
    return part.split(/(\{\d+(?::[on])?\})/).map(token => {
      const [, hole, ordinal] = /^\{(\d+)(?::([on]))?\}$/.exec(token) ?? [];
      if (!hole) return token;
      const value = holes[Number(hole)];
      return isValidElement(value) || Array.isArray(value) ? value as ReactNode : write(value, ordinal);
    });
  });
  return createElement(Fragment, null, ...build(dictionary[key] || key));
}

/** Para a frase que fica guardada no aparelho: sai em português, e quem mostra traduz para o idioma daquela hora */
export function inPortuguese<T>(write: () => T): T {
  isStoring = true;
  try {
    return write();
  } finally {
    isStoring = false;
  }
}

/** O que o sistema gravou em português ("3ª tentativa", "Não compareceu"), traduzido só para mostrar */
export function tSaved(text: string): string {
  const dictionary = getWords();
  if (!dictionary || dictionary[text]) return dictionary?.[text] || text;
  const numbers: string[] = [];
  const key = text.replace(/\d+/g, number => `{${numbers.push(number) - 1}}`);
  return dictionary[key] ? fill(dictionary[key], numbers) : text;
}

const HOLE = /\{(\d+)(?::([on]))?\}/g;
const isNothing = (value: unknown) => value === null || value === undefined || typeof value === 'boolean';
const write = (value: unknown, ordinal?: string) => isNothing(value) ? '' : ordinal ? toOrdinal(Number(value), ordinal === 'n') : String(value);
const fill = (text: string, holes: unknown[]) => text.replace(HOLE, (_, index, ordinal) => write(holes[index], ordinal));
const join = (strings: TemplateStringsArray, values: unknown[]) => strings.reduce((text, next, index) => text + write(values[index - 1]) + next);

/** Na tradução se escreve `{0:o}` no inglês (1st, 2nd, 3rd, 11th) e `{0:n}` no espanhol, antes de nome masculino (1.er set, 2.º set) */
const toOrdinal = (number: number, isSpanish: boolean) => {
  if (isSpanish) return `${number}${[1, 3].includes(number % 10) && number % 100 !== 11 ? '.er' : '.º'}`;
  const isTeen = number % 100 > 10 && number % 100 < 14;
  return `${number}${(!isTeen && ['', 'st', 'nd', 'rd'][number % 10]) || 'th'}`;
};

class Piece {
  constructor(readonly strings: TemplateStringsArray, readonly values: unknown[]) {}
}

const show = (strings: TemplateStringsArray, values: unknown[]): ReactNode => values.some(value => typeof value === 'object' && value !== null)
  ? createElement(Fragment, null, ...strings.flatMap((text, index) => [values[index - 1] as ReactNode, text]))
  : join(strings, values);

/** Junta os pedaços em uma frase só, com os valores e as marcas numerados na ordem em que aparecem */
function flatten(whole: Piece) {
  const holes: unknown[] = [], marks: React.ReactElement[] = [];
  const read = ({ strings, values }: Piece): string => strings.reduce((text, next, index) => {
    const value = values[index - 1];
    if (value instanceof Piece) return text + read(value) + next;
    const inside = isValidElement<{ children?: unknown }>(value) ? value.props.children : null;
    if (inside instanceof Piece) {
      const mark = marks.push(value as React.ReactElement) - 1;
      return `${text}<${mark}>${read(inside)}</${mark}>${next}`;
    }
    return isNothing(value) ? text + next : `${text}{${holes.push(value) - 1}}${next}`;
  }, '').toString();
  return { key: read(whole), holes, marks };
}
