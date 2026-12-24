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
import { bit, t } from '@/i18n/t';

/** "Ganha o menor tempo" */
export function getWinnerText(fields: CampoModelo[]) {
  const game = readGameRules(fields);
  if (game) return t`Ganha quem vence mais${game.sport.moves ? bit` lutas` : bit``}`;
  if (getHeightField(fields)) return t('Ganha a maior altura');
  const { resultType, lowerWins } = toForm(fields);
  if (getRulesKind(fields) === 'criteria' && !lowerWins) return t('Ganha a melhor nota');
  return resultType === 'tempo' ? t('Ganha o menor tempo')
    : resultType === 'distancia' ? t('Ganha a maior distância')
    : t`Ganha quem faz ${lowerWins ? bit`menos` : bit`mais`} pontos`;
}

export const LANE = { one: t('raia'), many: t('raias') };

const getParts = (fields: CampoModelo[]) => getCalculation(getScoringFields(fields))?.parts ?? [];

function getStartText(fields: CampoModelo[]) {
  const { enabled, lanes, allowsFinal } = getHeatSettings(fields);
  if (!enabled) return getAskedStart(fields) && t('todos largam juntos');
  return t`${lanes > 0 ? countNoun(lanes, LANE) : bit`em ${getPlanText(fields).turn.many}`}${allowsFinal ? bit`, com final` : bit``}`;
}

function getAttemptsText(fields: CampoModelo[]) {
  const parts = getParts(fields);
  const extra = parts.filter(({ metadados }) => metadados?.final).length;
  return parts.length > 0 && t`${countNoun(parts.length - extra, { one: t('tentativa'), many: t('tentativas') })}${extra > 0 ? bit` e mais ${extra} na final` : bit``}`;
}

function getBarText(fields: CampoModelo[]) {
  const bar = getHeightField(fields)?.metadados?.barra;
  return bar && t`começa em ${formatBar(bar.inicio)}`;
}

function getSeriesText(fields: CampoModelo[]) {
  const { venue, targets, rounds, shots } = readTargetRules(fields, (getSavedVenue(fields) as RoundVenue | undefined) ?? null);
  const { place, round } = getTargetWords(venue, shots);
  return `${countNoun(rounds, round)}, ${countNoun(targets, place)}`;
}

function getPanelText(fields: CampoModelo[]) {
  const [panel, criteria] = [getPanelSize(fields), getParts(fields).length];
  return [
    panel && countNoun(panel, { one: t('jurado'), many: t('jurados') }),
    criteria > 0 && countNoun(criteria, { one: t('critério'), many: t('critérios') }),
  ].filter(Boolean).join(', ');
}

function getGameText(fields: CampoModelo[]) {
  const game = readGameRules(fields);
  return game && !game.sport.moves && describeFormat(game).replace(/minut[oe]s/, 'min');
}

/** O que é próprio de cada prova, além de como se ganha. Vazio quando as regras não dizem. */
const DETAILS: Record<TemplateKind, (fields: CampoModelo[]) => string | false | null | undefined> = {
  race: getStartText,
  attempts: getAttemptsText,
  height: getBarText,
  rounds: getSeriesText,
  criteria: getPanelText,
  games: getGameText,
  chess: fields => countNoun(readChessSettings(getMainField(fields)?.metadados?.jogo).boards, { one: t('tabuleiro'), many: t('tabuleiros') }),
};

/** As regras para a linha de uma lista: "8 raias, com final" ao lado da categoria e "Ganha o menor tempo" embaixo */
export function describeRules(fields: CampoModelo[]) {
  const kind = getRulesKind(fields);
  const { length } = getScoringFields(fields);
  // Montadas campo por campo: o que se sabe é quantos campos são
  const detail = (kind && DETAILS[kind](fields)) || (length > 1 && t`ficha com ${length} campos`);
  return { winner: getWinnerText(fields), detail: detail ? keepNumbersTogether(toSentence(detail)) : undefined };
}
