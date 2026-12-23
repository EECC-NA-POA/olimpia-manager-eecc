import type { CampoModelo } from '@/types/dynamicScoring';
import { readChessSettings } from './boardGames';
import { formatBar, getHeightField } from './heights';
import { countNoun, getPlanText, toSentence } from './planText';
import { getAskedStart } from './raceStart';
import { getCalculation, getHeatSettings, getScoringFields } from './scoring';
import { toForm } from './scoringModelForm';
import { getMainField, getRulesKind, getSavedVenue, type TemplateKind } from './scoringTemplates';
import { describeFormat, readGameRules } from './sports';
import { getTargetWords, readTargetRules } from './targets';
import { keepNumbersTogether } from './text';
import type { RoundVenue } from './venues';
import { getPanelSize } from './votes';

/** "Ganha o menor tempo" */
export function getWinnerText(fields: CampoModelo[]) {
  const game = readGameRules(fields);
  if (game) return `Ganha quem vence mais${game.sport.family === 'fight' ? ' lutas' : ''}`;
  if (getHeightField(fields)) return 'Ganha a maior altura';
  const { resultType, lowerWins } = toForm(fields);
  if (getRulesKind(fields) === 'criteria' && !lowerWins) return 'Ganha a melhor nota';
  return resultType === 'tempo' ? 'Ganha o menor tempo'
    : resultType === 'distancia' ? 'Ganha a maior distância'
    : `Ganha quem faz ${lowerWins ? 'menos' : 'mais'} pontos`;
}

export const LANE = { one: 'raia', many: 'raias' };

const getParts = (fields: CampoModelo[]) => getCalculation(getScoringFields(fields))?.parts ?? [];

function getStartText(fields: CampoModelo[]) {
  const { enabled, lanes, allowsFinal } = getHeatSettings(fields);
  if (!enabled) return getAskedStart(fields) && 'todos largam juntos';
  return `${lanes > 0 ? countNoun(lanes, LANE) : `em ${getPlanText(fields).turn.many}`}${allowsFinal ? ', com final' : ''}`;
}

function getAttemptsText(fields: CampoModelo[]) {
  const parts = getParts(fields);
  const extra = parts.filter(({ metadados }) => metadados?.final).length;
  return parts.length > 0 && `${countNoun(parts.length - extra, { one: 'tentativa', many: 'tentativas' })}${extra > 0 ? ` e mais ${extra} na final` : ''}`;
}

function getBarText(fields: CampoModelo[]) {
  const bar = getHeightField(fields)?.metadados?.barra;
  return bar && `começa em ${formatBar(bar.inicio)}`;
}

function getSeriesText(fields: CampoModelo[]) {
  const { venue, targets, rounds, shots } = readTargetRules(fields, (getSavedVenue(fields) as RoundVenue | undefined) ?? null);
  const { place, round } = getTargetWords(venue, shots);
  return `${countNoun(rounds, round)}, ${countNoun(targets, place)}`;
}

function getPanelText(fields: CampoModelo[]) {
  const [panel, criteria] = [getPanelSize(fields), getParts(fields).length];
  return [
    panel && countNoun(panel, { one: 'jurado', many: 'jurados' }),
    criteria > 0 && countNoun(criteria, { one: 'critério', many: 'critérios' }),
  ].filter(Boolean).join(', ');
}

function getGameText(fields: CampoModelo[]) {
  const game = readGameRules(fields);
  return game && game.sport.family !== 'fight' && describeFormat(game).replace('minutos', 'min');
}

/** O que é próprio de cada prova, além de como se ganha. Vazio quando as regras não dizem. */
const DETAILS: Record<TemplateKind, (fields: CampoModelo[]) => string | false | null | undefined> = {
  race: getStartText,
  attempts: getAttemptsText,
  height: getBarText,
  rounds: getSeriesText,
  criteria: getPanelText,
  games: getGameText,
  chess: fields => countNoun(readChessSettings(getMainField(fields)?.metadados?.jogo).boards, { one: 'tabuleiro', many: 'tabuleiros' }),
};

/** As regras para a linha de uma lista: "8 raias, com final" ao lado da categoria e "Ganha o menor tempo" embaixo */
export function describeRules(fields: CampoModelo[]) {
  const kind = getRulesKind(fields);
  const { length } = getScoringFields(fields);
  // Montadas campo por campo: o que se sabe é quantos campos são
  const detail = (kind && DETAILS[kind](fields)) || (length > 1 && `ficha com ${length} campos`);
  return { winner: getWinnerText(fields), detail: detail ? keepNumbersTogether(toSentence(detail)) : undefined };
}
