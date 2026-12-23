import { describe, expect, it } from 'vitest';
import type { Score } from '@/lib/api/scores';
import { SITUATION_KEY } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { hasTwoAnswers, joinScores, listConflict, readScore } from './readScore';

const field = (key: string, label: string, metadados: CampoModelo['metadados']): CampoModelo =>
  ({ id: 1, modelo_id: 1, chave_campo: key, rotulo_campo: label, tipo_input: 'text', obrigatorio: false, ordem_exibicao: 1, metadados });
const score = (values: Score['values'], judgeId = 'eu') => ({ judgeId, values }) as Score;
const time = (ms: number, text: string) => ({ value: ms, text });
const meters = (value: number) => ({ value, text: `${value.toFixed(2).replace('.', ',')} m` });

const race = [field('resultado', 'Tempo', { formato_resultado: 'tempo' })];
const jump = [
  field('resultado', 'Melhor marca', { formato_resultado: 'distancia', calculo: 'maior' }),
  field('tentativa_1', '1ª tentativa', { formato_resultado: 'distancia', parte: true }),
  field('tentativa_2', '2ª tentativa', { formato_resultado: 'distancia', parte: true }),
];
const free = [field('gols', 'Gols', {}), field('faltas', 'Faltas', {})];

describe('readScore', () => {
  it('põe a melhor marca em grande e as tentativas embaixo, sem partir nenhuma no fim da linha', () =>
    expect(readScore(jump, { resultado: meters(4.1), tentativa_1: meters(4.1), tentativa_2: { value: 0, text: 'X' } }))
      .toEqual({ main: '4,10 m', situation: null, rest: '1ª\u00a04,10\u00a0m, 2ª\u00a0Queimou' }));
  it('mostra o motivo no lugar do número para quem não teve resultado', () =>
    expect(readScore(jump, { [SITUATION_KEY]: { value: 0, text: 'Desclassificado' }, tentativa_1: meters(4.1) })).toMatchObject({ main: null, situation: 'Desclassificado' }));
  it('sem resultado, uma tentativa só não vai para o lugar dele: fica embaixo do nome, com qual foi', () =>
    expect(readScore(jump, { tentativa_1: { value: 0, text: 'X' } })).toEqual({ main: null, situation: null, rest: '1ª\u00a0Queimou' }));
  it('não escolhe um resultado quando a regra não diz qual é', () =>
    expect(readScore(free, { gols: { value: 3, text: '3' }, faltas: { value: 2, text: '2' } })).toEqual({ main: null, situation: null, rest: 'Gols: 3, Faltas: 2' }));
});

describe('joinScores', () => {
  it('junta as tentativas de dois juízes e refaz o melhor; na mesma tentativa vale a deste', () => {
    const joined = joinScores(jump, { mine: score({ tentativa_1: meters(3.9) }), others: [score({ tentativa_1: meters(5), tentativa_2: meters(4.5) }, 'outro')] });
    expect([joined.tentativa_1, joined.tentativa_2, joined.resultado].map(({ text }) => text)).toEqual(['3,90 m', '4,50 m', '4,50 m']);
  });
  it('não mistura prova de uma nota só: vale a deste juiz', () =>
    expect(joinScores(race, { mine: score({ resultado: time(11000, '00:11.0') }), others: [score({ resultado: time(9000, '00:09.0') }, 'outro')] }).resultado.value).toBe(11000));
});

describe('hasTwoAnswers', () => {
  const answers = (...texts: string[]) => texts.map((text, index) => score({ resultado: time(0, text) }, `juiz ${index}`));

  it('lê 12,5 s e 12,50 s como o mesmo tempo', () => expect(hasTwoAnswers(race, answers('00:12.5', '00:12.500'))).toBe(false));
  it('acusa dois tempos diferentes', () => expect(hasTwoAnswers(race, answers('00:12.5', '00:12.6'))).toBe(true));
  it('acusa um tempo contra um "não compareceu"', () =>
    expect(hasTwoAnswers(race, [...answers('00:12.5'), score({ [SITUATION_KEY]: { value: 0, text: 'Não compareceu' } }, 'outro')])).toBe(true));
  it('não acusa quem marcou tentativas diferentes da mesma pessoa', () =>
    expect(hasTwoAnswers(jump, [score({ tentativa_1: meters(4) }), score({ tentativa_2: meters(4.2) }, 'outro')])).toBe(false));
});

describe('listConflict', () => {
  it('mostra os resultados de cada juiz, sem repetir', () =>
    expect(listConflict(race, [score({ resultado: time(12500, '00:12.5') }), score({ resultado: time(12500, '00:12.500') }, 'b'), score({ resultado: time(12600, '00:12.6') }, 'c')]))
      .toEqual(['12,5 s', '12,6 s']));
  it('com o mesmo melhor, mostra a tentativa que não bate', () => {
    const best = { tentativa_2: meters(5), resultado: meters(5) };
    expect(listConflict(jump, [score({ tentativa_1: meters(4.1), ...best }), score({ tentativa_1: meters(4.2), ...best }, 'outro')])).toEqual(['1ª tentativa, 4,10 m', '4,20 m']);
  });
});
