import { useMemo } from 'react';
import { type RangeRules, RangePreview, TargetRange } from '@/components/venue/TargetRange';
import { isTeamModality } from '@/hooks/useEventModalities';
import { countNoun } from '@/lib/planText';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { fillTargets, getRangeSurface, getTargetText, getTargetWords, joinTargetScores, listFillLanes, listTargetLanes, readTargetRules, type TargetRules } from '@/lib/targets';
import type { RoundVenue } from '@/lib/venues';
import { readHeatPlan } from '@/lib/heats';
import type { PlanBoard, PlannerProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { TargetSheets } from './TargetSheets';
import { TurnTimes } from './TurnTimes';
import { bit, t } from '@/i18n/t';

function createBoard(rules: TargetRules, isTeam: boolean): PlanBoard {
  const text = getTargetText(rules);
  const { place } = getTargetWords(rules.venue, rules.shots);
  const lanes = listTargetLanes(rules);
  const range: RangeRules = rules;
  return {
    text,
    words: {
      help: t`Toque em uma ${isTeam ? bit`equipe` : bit`pessoa`} e depois ${place.isMasculine ? bit`no` : bit`na`} ${place.one}.`,
      waiting: t`Esperando, sem ${place.one}`,
      complete: t`${isTeam ? bit`Toda equipe` : bit`Todo mundo`} tem ${place.one}`,
      without: t`sem ${place.one}`,
      takeOut: t`Tirar ${place.isMasculine ? bit`do` : bit`da`} ${place.one}`,
      draw: t`Sortear ${place.isMasculine ? bit`os` : bit`as`} ${place.many}`,
    },
    surface: getRangeSurface(rules.venue),
    pose: 'stand',
    size: { initial: lanes.length },
    getLanes: () => lanes,
    getFillOrder: () => listFillLanes(rules),
    getStartText: count => {
      const turns = Math.max(1, Math.ceil(count / lanes.length));
      return t`${countNoun(rules.targets, place)}, ${rules.perTarget} em cada ${place.isMasculine ? bit`um` : bit`uma`}: ${turns === 1 ? bit`é` : bit`são`} ${countNoun(turns, text.turn)}.`;
    },
    Board: ({ seats, label, children }) => <TargetRange rules={range} label={label} seats={seats.flatMap(({ lane, ...piece }) => lane === null ? [] : [{ ...piece, lane }])}>{children}</TargetRange>,
    Preview: () => <RangePreview rules={range} />,
    Sheets: props => <TargetSheets {...props} rules={rules} />,
    Below: props => <TurnTimes {...props} text={text} />,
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
  const board = useMemo(() => createBoard(rules, isTeam), [rulesKey, isTeam]);
  const joined = useMemo(() => joinTargetScores(scores, fields, readHeatPlan(fields)), [scores, fields]);
  return <BoardPlanner {...props} scores={joined} board={board} />;
}
