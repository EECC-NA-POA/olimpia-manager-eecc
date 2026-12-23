import type { LauncherProps } from '@/components/judge/launchers';
import type { LanePlace } from '@/components/venue/LaneBoard';
import { getTeamColors } from '@/components/venue/Piece';
import { applyQueued, type Score } from '@/lib/api/scores';
import { getRaceScores, getRunners, isDone, isFinal, readHeatPlan } from '@/lib/heats';
import { getFirstName, shortenName } from '@/lib/names';
import { describePlace, describeTurn, getPlanText } from '@/lib/planText';
import { type Mark, type RacePerson, readMark, roundTime, toChanges, toOfficial } from '@/lib/race';
import { describeTime, FINAL_HEAT, getHeatSettings, getResultText, getTimeField, SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { getModalityLabel, isTeamModality } from './useEventModalities';
import { useScoreQueue } from './useScoreQueue';

/** Quantas letras cabem na raia ao lado do tempo */
const MAX_TEAM_NAME = 14;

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
  const waiting = queue.waiting.filter(({ modalityId }) => modalityId === modality.id);
  const scores = getRaceScores(applyQueued(context.scores, judgeId, waiting), entrants);
  const runners = getRunners(plan, scores, entrants.map(({ id }) => id));

  const isTeam = isTeamModality(modality);
  const text = getPlanText(fields);
  const byId = new Map(entrants.map(entrant => [entrant.id, entrant]));
  const getName = (id: string) => byId.get(id)?.name ?? 'Nome não carregado';
  /** As palavras que todas as equipes têm não dizem qual é qual */
  const teamWords = entrants.map(({ name }) => name.split(' '));
  const isShared = (word: string) => teamWords.every(words => words.includes(word));
  const describeScore = ({ values }: Score) => getResultText(fields, values) ?? values[SITUATION_KEY]?.text ?? '';
  /** "bateria 2" ou "final". Nulo é nota antiga, lançada sem bateria. */
  const describeHeat = (heat: number | null) => heat === null ? 'sem bateria' : describeTurn(text, heat);
  const getColor = getTeamColors(entrants.map(({ branchName }) => branchName));
  /** Em quem a nota é gravada: na prova de equipe, em cada pessoa dela */
  const getTargets = (id: string) => byId.get(id)?.members?.map(({ athleteId }) => ({ athleteId, teamId: Number(id) })) ?? [{ athleteId: id, teamId: null }];

  return {
    eventId, judgeId, modality, fields, entrants, place, decimals, scores, runners, isTeam, noun: isTeam ? 'equipe' : 'pessoa', getName, describeScore,
    title: getModalityLabel(modality),
    hasPlan: !!plan,
    size: plan?.size || settings.lanes,
    allowsFinal: settings.allowsFinal,
    getEntrant: (id: string) => byId.get(id),
    getColor: (id: string) => getColor(byId.get(id)?.branchName ?? ''),
    describeHeat,
    /** Para caber em uma linha: "Caxias Revezamento B" vira "Caxias B" */
    getShortName: (id: string) => {
      const name = getName(id);
      if (!isTeam) return shortenName(name);
      return (name.length > MAX_TEAM_NAME && name.split(' ').filter(word => !isShared(word)).join(' ')) || name;
    },
    /** Como chamar em uma frase: o primeiro nome, ou mais um pouco quando ele se repete */
    getCall: (id: string) => {
      const name = getName(id);
      if (isTeam || !byId.has(id)) return name;
      const first = getFirstName(name);
      return entrants.filter(entrant => getFirstName(entrant.name) === first).length > 1 ? shortenName(name, 0) : first;
    },
    /** "12,4 s" ou "Não terminou", como vai ficar na nota */
    describeMark: (mark: Mark) => {
      if ('situation' in mark) return mark.situation;
      const time = toOfficial(mark, decimals);
      return describeTime(time.ms, time.decimals);
    },
    /** "0,2 s", entre os dois tempos como aparecem na tela */
    describeGap: (from: number, to: number) => describeTime(roundTime(to, decimals) - roundTime(from, decimals), decimals),
    readMark: ({ values }: Score) => readMark(values, timeKey),
    /** Cada pessoa fica com um tempo só, fora a final: um novo troca o que ela já tem em outra bateria */
    describeOtherHeat: (id: string, heat: number | null) => {
      const other = heat !== FINAL_HEAT && runners.find(runner => runner.id === id && !isFinal(runner) && runner.heat !== heat && runner.score);
      return other ? `Já tem ${describeScore(other.score)}, ${describeHeat(other.heat)}` : undefined;
    },
    /** Para a busca: primeiro quem ainda não tem resultado */
    listPeople: (without: string[]) => entrants
      .filter(({ id }) => !without.includes(id))
      .map(({ id, name, number, branchName }) => {
        const runner = runners.find(other => other.id === id && !isFinal(other));
        const place = runner && describePlace(text, runner, Infinity);
        return {
          id, number,
          label: number ? `Nº ${number}, ${name}` : name,
          hint: [runner?.score && `Já tem ${describeScore(runner.score)}`, place, branchName].filter(Boolean).join(', '),
          isDone: !!runner && isDone(runner),
        };
      })
      .sort((a, b) => Number(a.isDone) - Number(b.isDone)),
    /** Equipe sem atletas pode correr, mas a nota dela ainda não tem onde ser gravada */
    canSave: (id: string) => getTargets(id).length > 0,
    getTargets,
    save: (heat: number | null, results: (RacePerson & { mark: Mark })[]) => queue.add(results.flatMap(({ id, lane, mark }) => getTargets(id).map(target => ({
      ...target, modalityId: modality.id, modelId, fields: [], changes: toChanges(mark, { heat, lane }, { heatKey: settings.key, timeKey, decimals }),
    })))),
    /** Por que o banco não aceitou a marca desta pessoa */
    getRefusal: (id: string) => getTargets(id).map(({ athleteId }) => queue.getRefusal(modality.id, athleteId)).find(Boolean) ?? null,
    isWaiting: (id: string) => waiting.some(({ athleteId }) => getTargets(id).some(target => target.athleteId === athleteId)),
    retry: queue.retry,
    discard: (id: string) => getTargets(id).forEach(({ athleteId }) => queue.discard(modality.id, athleteId)),
  };
}

export type Race = ReturnType<typeof useRace>;
