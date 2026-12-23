import { useMemo } from 'react';
import { type RangeRules, RangePreview, TargetRange } from '@/components/venue/TargetRange';
import { isTeamModality } from '@/hooks/useEventModalities';
import { countNoun } from '@/lib/planText';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { fillTargets, getTargetText, getTargetWords, joinTargetScores, listFillLanes, listTargetLanes, readTargetRules, type TargetRules } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import { readHeatPlan } from '@/lib/heats';
import type { PlanBoard, PlannerProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { TargetSheets } from './TargetSheets';
import { TurnTimes } from './TurnTimes';

/** A cor das abas acompanha o chão */
const SURFACES: Record<RoundVenue, string> = { target: 'track', pegs: 'track', range: 'gallery', bowling: 'alley' };

function createBoard(rules: TargetRules, isTeam: boolean, fields: PlannerProps['fields']): PlanBoard {
  const text = getTargetText(rules);
  const { place } = getTargetWords(rules.venue, rules.shots);
  const article = place.isMasculine ? 'o' : 'a';
  const lanes = listTargetLanes(rules);
  const range: RangeRules = rules;
  return {
    text,
    words: {
      help: `Toque em uma ${isTeam ? 'equipe' : 'pessoa'} e depois n${article} ${place.one}.`,
      waiting: `Esperando, sem ${place.one}`,
      complete: `${isTeam ? 'Toda equipe' : 'Todo mundo'} tem ${place.one}`,
      without: `sem ${place.one}`,
      takeOut: `Tirar d${article} ${place.one}`,
      draw: `Sortear ${article}s ${place.many}`,
    },
    surface: SURFACES[rules.venue ?? 'target'],
    pose: 'stand',
    size: { initial: lanes.length },
    getLanes: () => lanes,
    getFillOrder: () => listFillLanes(rules),
    getStartText: count => {
      const turns = Math.max(1, Math.ceil(count / lanes.length));
      return `${countNoun(rules.targets, place)}, ${rules.perTarget} em cada ${place.isMasculine ? 'um' : 'uma'}: ${turns === 1 ? 'é' : 'são'} ${countNoun(turns, text.turn)}.`;
    },
    Board: ({ seats, label, children }) => <TargetRange rules={range} label={label} seats={seats.map(({ lane, ...piece }) => ({ ...piece, lane: lane! }))}>{children}</TargetRange>,
    Preview: () => <RangePreview rules={range} />,
    Sheets: props => <TargetSheets {...props} rules={rules} />,
    Below: props => <TurnTimes {...props} fields={fields} />,
    fill: fillTargets,
  };
}

/** Arco, tiro ao alvo, boliche e argola: quem vai em cada turno, em que alvo e em que letra */
export function TargetPlanner(props: PlannerProps) {
  const { modality, fields, scores } = props;
  const isTeam = isTeamModality(modality);
  const rules = readTargetRules(fields, getModalityVenue(modality, fields) as RoundVenue | null);
  // Cada mudança na montagem relê os campos: o desenho continua o mesmo, senão o alvo aberto fecharia
  const rulesKey = JSON.stringify(rules);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const board = useMemo(() => createBoard(rules, isTeam, fields), [rulesKey, isTeam]);
  const joined = useMemo(() => joinTargetScores(scores, fields, readHeatPlan(fields)), [scores, fields]);
  return <BoardPlanner {...props} scores={joined} board={board} />;
}
