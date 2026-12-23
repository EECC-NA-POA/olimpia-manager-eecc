import { describe, expect, it } from 'vitest';
import type { CampoModelo } from '@/types/dynamicScoring';
import { describeRules as describeWithFixedSpaces } from './rulesText';
import { toRows } from './scoringModelForm';
import { suggestAnswers, type TemplateAnswers, toTemplateForm } from './scoringTemplates';

/** As regras que as perguntas gravam para uma modalidade com este nome */
const rulesOf = (nome: string, answers: Partial<TemplateAnswers> = {}) =>
  toRows(toTemplateForm({ ...suggestAnswers({ nome, tipo_pontuacao: null, faixa_etaria: null }), ...answers }, []), []) as CampoModelo[];

const describeRules = (fields: CampoModelo[]) => describeWithFixedSpaces(fields).replace(/\u00A0/g, ' ');

const field = (chave_campo: string, metadados: CampoModelo['metadados'] = null, tipo_input: CampoModelo['tipo_input'] = 'number') =>
  ({ id: 1, modelo_id: 1, chave_campo, rotulo_campo: chave_campo, tipo_input, obrigatorio: true, ordem_exibicao: 1, metadados }) as CampoModelo;

describe('describeRules', () => {
  it('diz as raias, as turmas ou que todos largam juntos', () => {
    expect(describeRules(rulesOf('Corrida 100 metros rasos'))).toBe('Ganha o menor tempo. Até 8 raias, com final');
    expect(describeRules(rulesOf('Natação 50 m livre'))).toBe('Ganha o menor tempo. Até 6 raias');
    expect(describeRules(rulesOf('Corrida de rua 5 km'))).toBe('Ganha o menor tempo. Todos largam juntos');
    expect(describeRules(rulesOf('Corrida de rua 5 km', { start: 'heats', hasFinal: false }))).toBe('Ganha o menor tempo. Em ondas');
  });

  it('conta as tentativas, e à parte as que são só na final', () => {
    expect(describeRules(rulesOf('Salto em distância'))).toBe('Ganha a maior distância. 3 tentativas');
    expect(describeRules(rulesOf('Salto em distância', { attempts: 1 }))).toBe('Ganha a maior distância. 1 tentativa');
    expect(describeRules(rulesOf('Lançamento de dardo', { extraAttempts: 3 }))).toBe('Ganha a maior distância. 3 tentativas e mais 3 na final');
  });

  it('usa as palavras de cada modalidade', () => {
    expect(describeRules(rulesOf('Salto em altura', { barStart: 110 }))).toBe('Ganha a maior altura. Começa em 1,10 m');
    expect(describeRules(rulesOf('Tiro com arco'))).toBe('Ganha quem faz mais pontos. 6 séries, 3 alvos');
    expect(describeRules(rulesOf('Boliche'))).toBe('Ganha quem faz mais pontos. 2 partidas, 3 pistas');
    expect(describeRules(rulesOf('Declamação de poesia'))).toBe('Ganha a melhor nota. 3 jurados, 4 critérios');
    expect(describeRules(rulesOf('Vôlei de quadra'))).toBe('Ganha quem vence mais. Melhor de 3 sets até 25');
    expect(describeRules(rulesOf('Futsal'))).toMatch(/^Ganha quem vence mais\. 2 tempos de \d+ minutos$/);
    expect(describeRules(rulesOf('Judô'))).toBe('Ganha quem vence mais lutas');
    expect(describeRules(rulesOf('Xadrez', { boards: 12 }))).toBe('Ganha quem faz mais pontos. 12 tabuleiros');
  });

  it('não separa o número da palavra dele', () => {
    expect(describeWithFixedSpaces(rulesOf('Declamação de poesia'))).toBe('Ganha a melhor nota. 3\u00A0jurados, 4\u00A0critérios');
    expect(describeWithFixedSpaces(rulesOf('Vôlei de quadra'))).toBe('Ganha quem vence mais. Melhor de 3\u00A0sets até\u00A025');
  });

  it('entende regra antiga e montada campo por campo', () => {
    expect(describeRules([field('resultado', { formato_resultado: 'pontos' })])).toBe('Ganha quem faz mais pontos');
    expect(describeRules([field('resultado'), field('faltas'), field('saldo')])).toBe('Ganha quem faz mais pontos. O juiz preenche 3 campos');
    expect(describeRules([field('resultado', { formato_resultado: 'tempo' })])).toBe('Ganha o menor tempo');
    expect(describeRules([field('resultado', { modelo: 'games' })])).toBe('Ganha quem faz mais pontos');
  });
});
