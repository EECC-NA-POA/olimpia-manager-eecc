import { describe, expect, it } from 'vitest';
import type { CampoModelo } from '@/types/dynamicScoring';
import { describeRules as describeWithFixedSpaces } from './rulesText';
import { PLAN_KEY } from './scoring';
import { toRows } from './scoringModelForm';
import { suggestAnswers, type TemplateAnswers, toTemplateForm } from './scoringTemplates';

/** As regras que as perguntas gravam para uma modalidade com este nome */
const rulesOf = (nome: string, answers: Partial<TemplateAnswers> = {}) =>
  toRows(toTemplateForm({ ...suggestAnswers({ nome, tipo_pontuacao: null, faixa_etaria: null }), ...answers }, []), []) as CampoModelo[];

/** O que fica ao lado da categoria e, embaixo, como se ganha */
const describeRules = (fields: CampoModelo[]) => {
  const { detail, winner } = describeWithFixedSpaces(fields);
  return [detail?.replace(/\u00A0/g, ' '), winner].filter(Boolean).join(' | ');
};

const field = (chave_campo: string, metadados: CampoModelo['metadados'] = null, tipo_input: CampoModelo['tipo_input'] = 'number') =>
  ({ id: 1, modelo_id: 1, chave_campo, rotulo_campo: chave_campo, tipo_input, obrigatorio: true, ordem_exibicao: 1, metadados }) as CampoModelo;

describe('describeRules', () => {
  it('diz as raias, as turmas ou que todos largam juntos', () => {
    expect(describeRules(rulesOf('Corrida 100 metros rasos'))).toBe('8 raias, com final | Ganha o menor tempo');
    expect(describeRules(rulesOf('Natação 50 m livre'))).toBe('6 raias | Ganha o menor tempo');
    expect(describeRules(rulesOf('Corrida de rua 5 km'))).toBe('Todos largam juntos | Ganha o menor tempo');
    expect(describeRules(rulesOf('Corrida de rua 5 km', { start: 'heats', hasFinal: false }))).toBe('Em ondas | Ganha o menor tempo');
  });

  it('conta as tentativas, e à parte as que são só na final', () => {
    expect(describeRules(rulesOf('Salto em distância'))).toBe('3 tentativas | Ganha a maior distância');
    expect(describeRules(rulesOf('Salto em distância', { attempts: 1 }))).toBe('1 tentativa | Ganha a maior distância');
    expect(describeRules(rulesOf('Lançamento de dardo', { extraAttempts: 3 }))).toBe('3 tentativas e mais 3 na final | Ganha a maior distância');
  });

  it('usa as palavras de cada modalidade', () => {
    expect(describeRules(rulesOf('Salto em altura', { barStart: 110 }))).toBe('Começa em 1,10 m | Ganha a maior altura');
    expect(describeRules(rulesOf('Tiro com arco'))).toBe('6 séries, 3 alvos | Ganha quem faz mais pontos');
    expect(describeRules(rulesOf('Boliche'))).toBe('2 partidas, 3 pistas | Ganha quem faz mais pontos');
    expect(describeRules(rulesOf('Declamação de poesia'))).toBe('3 jurados, 4 critérios | Ganha a melhor nota');
    expect(describeRules(rulesOf('Vôlei de quadra'))).toBe('Melhor de 3 sets até 25 | Ganha quem vence mais');
    expect(describeRules(rulesOf('Futsal'))).toMatch(/^2 tempos de \d+ min \| Ganha quem vence mais$/);
    expect(describeRules(rulesOf('Judô'))).toBe('Ganha quem vence mais lutas');
    expect(describeRules(rulesOf('Xadrez', { boards: 12 }))).toBe('12 tabuleiros | Ganha quem faz mais pontos');
  });

  it('não separa o número da palavra dele', () => {
    expect(describeWithFixedSpaces(rulesOf('Declamação de poesia')).detail).toBe('3\u00A0jurados, 4\u00A0critérios');
    expect(describeWithFixedSpaces(rulesOf('Vôlei de quadra')).detail).toBe('Melhor de 3\u00A0sets até\u00A025');
  });

  it('entende regra antiga e montada campo por campo', () => {
    expect(describeRules([field('resultado', { formato_resultado: 'pontos' })])).toBe('Ganha quem faz mais pontos');
    expect(describeRules([field('resultado'), field('faltas'), field('saldo')])).toBe('Ficha com 3 campos | Ganha quem faz mais pontos');
    expect(describeRules([field('resultado', { formato_resultado: 'tempo' })])).toBe('Ganha o menor tempo');
    expect(describeRules([field('resultado', { modelo: 'games' })])).toBe('Ganha quem faz mais pontos');
  });

  it('diz o que foi gravado, e não o que é costume', () => {
    const judged = toTemplateForm(suggestAnswers({ nome: 'Dança', tipo_pontuacao: null, faixa_etaria: null }), []);
    expect(describeRules(toRows({ ...judged, lowerWins: true }, []) as CampoModelo[])).toMatch(/\| Ganha quem faz menos pontos$/);
    expect(describeRules(rulesOf('Corrida 100 metros rasos', { lanes: 1, hasFinal: false }))).toBe('1 raia | Ganha o menor tempo');
  });

  it('no xadrez, conta os tabuleiros das regras, e não os da montagem', () => {
    const chess = rulesOf('Xadrez', { boards: 12 });
    const plan = field(PLAN_KEY, { por_bateria: 4, lugares: [{ id: 'a', bateria: 1, raia: 1 }] });
    expect(describeRules([...chess, plan])).toBe('12 tabuleiros | Ganha quem faz mais pontos');
  });
});
