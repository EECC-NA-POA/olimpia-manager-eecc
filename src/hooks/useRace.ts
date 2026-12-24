import type { LauncherProps } from '@/components/judge/launchers';
import type { LanePlace } from '@/components/venue/LaneBoard';
import { getTeamColors } from '@/components/venue/Piece';
import { applyQueued, type Score } from '@/lib/api/scores';
import { getRaceScores, getRunnerId, getRunners, isDone, isFinal, readHeatPlan } from '@/lib/heats';
import { getFirstName, shortenName, shortenTeam } from '@/lib/names';
import { describePlace, describeTurn, getPlanText } from '@/lib/planText';
import { type Mark, RACE_SITUATIONS, type RacePerson, readMark, roundTime, toChanges, toOfficial } from '@/lib/race';
import { describeTeam, getOrderNames, getRunning, getTeamSize } from '@/lib/relay';
import { describeTime, DISQUALIFIED, FINAL_HEAT, getHeatSettings, getResultText, getTimeField, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { getModalityLabel, isTeamModality } from './useEventModalities';
import { useQueuedScores, useScoreQueue } from './useScoreQueue';
import { t, tSaved } from '@/i18n/t';

/** Quantas letras cabem na raia ao lado do tempo */
const MAX_TEAM_NAME = 14;

export interface RaceResult extends RacePerson {
  mark: Mark;
  /** Quem correu pela equipe, quando o juiz disse */
  ran?: string[];
}

/** O que todas as telas de uma prova com raias usam: quem é quem, o que já foi lançado e como guardar */
export function useRace({ eventId, judgeId, modality, context, entrants }: LauncherProps) {
  const queue = useScoreQueue();
  const { modelId, modelFields: fields } = context;
  const settings = getHeatSettings(fields);
  const plan = readHeatPlan(fields);
  const place: LanePlace = getModalityVenue(modality, fields) === 'pool' ? 'pool' : 'track';
  /** Do cronômetro: décimos na corrida e centésimos na natação */
  const decimals = place === 'pool' ? 2 : 1;
  const timeKey = getTimeField(fields)!.chave_campo;

  // Sem internet, o que está na fila também conta: senão o juiz lançaria a bateria outra vez
  const waiting = useQueuedScores(modality.id);
  const scores = getRaceScores(applyQueued(context.scores, judgeId, waiting), entrants);
  const runners = getRunners(plan, scores, entrants.map(({ id }) => id));

  const isTeam = isTeamModality(modality);
  const text = getPlanText(fields);
  const byId = new Map(entrants.map(entrant => [entrant.id, entrant]));
  const getName = (id: string) => byId.get(id)?.name ?? t('Nome não carregado');
  const describeScore = ({ values }: Score) => getResultText(fields, values) ?? values[SITUATION_KEY]?.text ?? '';
  /** "bateria 2" ou "final". Nulo é nota antiga, lançada sem bateria. */
  const describeHeat = (heat: number | null) => heat === null ? t('sem bateria') : describeTurn(text, heat);
  const describeNext = (heat: number) => heat === FINAL_HEAT ? t('Ir para a final') : t`Ir para a ${describeTurn(text, heat)}`;
  const getColor = getTeamColors(entrants.map(({ branchName }) => branchName));
  /** A pessoa ou, na prova de equipe, todas as da equipe */
  const getMembers = (id: string) => byId.get(id)?.members?.map(({ athleteId }) => athleteId) ?? [id];
  const teamSize = getTeamSize(fields);
  /** Quem correu pela equipe: quem já tem o tempo dela ou quem a organização pôs. Nulo: há gente a mais e ninguém disse quem foi. */
  const getRan = (id: string, heat: number | null): string[] | null => {
    const team = byId.get(id);
    if (!team?.members) return [id];
    const timed = scores.filter(score => {
      const mark = score.heat === heat && getRunnerId(score) === id && readMark(score.values, timeKey);
      return mark && 'ms' in mark;
    });
    return timed.length > 0 ? [...new Set(timed.map(({ athleteId }) => athleteId))] : getRunning(team, plan, teamSize);
  };

  return {
    eventId, judgeId, modality, fields, entrants, place, decimals, scores, runners, isTeam, noun: isTeam ? t('equipe') : t('pessoa'), getName, describeScore,
    title: getModalityLabel(modality),
    hasPlan: !!plan,
    size: plan?.size || settings.lanes,
    allowsFinal: settings.allowsFinal,
    getEntrant: (id: string) => byId.get(id),
    getColor: (id: string) => getColor(byId.get(id)?.branchName ?? ''),
    describeHeat,
    describeNext,
    /** Para caber em uma linha */
    getShortName: (id: string) => isTeam ? shortenTeam(getName(id), entrants, MAX_TEAM_NAME) : shortenName(getName(id)),
    /** Como chamar em uma frase: o primeiro nome, ou mais um pouco quando ele se repete */
    getCall: (id: string) => {
      const name = getName(id);
      if (isTeam || !byId.has(id)) return name;
      const first = getFirstName(name);
      return entrants.filter(entrant => getFirstName(entrant.name) === first).length > 1 ? shortenName(name, 0) : first;
    },
    /** "12,4 s" ou "Não terminou", como vai ficar na nota */
    describeMark: (mark: Mark) => {
      if ('situation' in mark) return tSaved(mark.situation);
      const time = toOfficial(mark, decimals);
      return describeTime(time.ms, time.decimals);
    },
    /** "0,2 s", entre os dois tempos como aparecem na tela */
    describeGap: (from: number, to: number) => describeTime(roundTime(to, decimals) - roundTime(from, decimals), decimals),
    readMark: ({ values }: Score) => readMark(values, timeKey),
    /** Cada pessoa fica com um tempo só, fora a final: um novo troca o que ela já tem em outra bateria */
    describeOtherHeat: (id: string, heat: number | null) => {
      const other = heat !== FINAL_HEAT && runners.find(runner => runner.id === id && !isFinal(runner) && runner.heat !== heat && runner.score);
      return other ? t`Já tem ${describeScore(other.score)}, ${describeHeat(other.heat)}` : undefined;
    },
    /** Para a busca: primeiro quem ainda não tem resultado */
    listPeople: (without: string[]) => entrants
      .filter(({ id }) => !without.includes(id))
      .map(({ id, name, number, branchName }) => {
        const runner = runners.find(other => other.id === id && !isFinal(other));
        const place = runner && describePlace(text, runner, Infinity);
        return {
          id, number,
          label: number ? t`Nº ${number}, ${name}` : name,
          hint: [runner?.score && t`Já tem ${describeScore(runner.score)}`, place, branchName].filter(Boolean).join(', '),
          isDone: !!runner && isDone(runner),
        };
      })
      .sort((a, b) => Number(a.isDone) - Number(b.isDone)),
    /** Equipe sem atletas pode correr, mas a nota dela ainda não tem onde ser gravada */
    canSave: (id: string) => getMembers(id).length > 0,
    getMembers,
    getRan,
    teamSize,
    /** No revezamento, com o que mais desclassifica */
    situations: RACE_SITUATIONS.map(option => isTeam && option.value === DISQUALIFIED
      ? { ...option, hint: place === 'pool' ? t('Saiu antes do toque ou trocou a ordem') : t('Bastão fora da zona ou trocou a ordem') } : option),
    /** Quem corre cada trecho, para o desenho. Nulo: ninguém disse a ordem. */
    getOrder: (id: string) => { const team = byId.get(id); return team?.members ? getOrderNames(team, plan, teamSize) : null; },
    /** "1º Ana, 2º Bia...", para conferir na raia */
    describeTeam: (id: string) => describeTeam(byId.get(id) ?? { id, name: '' }, plan),
    /** O tempo da equipe vai para quem correu por ela */
    save: (heat: number | null, results: RaceResult[]) => queue.add(results.flatMap(({ id, lane, mark, ran = getRan(id, heat) ?? getMembers(id) }) => ran.map(athleteId => ({
      athleteId, teamId: byId.get(id)?.members ? Number(id) : null, modalityId: modality.id, modelId, fields: [], changes: toChanges(mark, { heat, lane }, { heatKey: settings.key, timeKey, decimals }),
    })))),
    /** Por que a marca desta pessoa parou na fila, e os pedidos parados */
    getRefusal: (id: string) => {
      const entries = queue.waiting.filter(({ modalityId, athleteId }) => modalityId === modality.id && getMembers(id).includes(athleteId));
      const refusal = queue.findRefusal(entries.map(entry => entry.id));
      return refusal ? { ...refusal, ids: entries.filter(entry => queue.notices.refusals[entry.id]?.type === refusal.type).map(entry => entry.id) } : null;
    },
    isWaiting: (id: string) => waiting.some(({ athleteId }) => getMembers(id).includes(athleteId)),
    /** Apaga o que este juiz lançou para a pessoa ou a equipe nesta bateria */
    remove: (id: string, heat: number | null) => queue.remove(
      scores.filter(score => score.judgeId === judgeId && score.heat === heat && getRunnerId(score) === id), { modalityId: modality.id, modelId, fields: [] },
    ),
  };
}

export type Race = ReturnType<typeof useRace>;
