import type { ComponentType } from 'react';
import { LaneBoard, type LanePlace, LanePreview } from '@/components/venue/LaneBoard';
import { isTeamModality } from '@/hooks/useEventModalities';
import { getCenterLanes, listLanes } from '@/lib/heats';
import { countNoun, HEAT_TEXT } from '@/lib/planText';
import { getHeatSettings } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { BoardProps, PlanBoard, PlannerProps, SheetsProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { FinalPicker } from './FinalPicker';
import { PlanSheets } from './PlanSheets';

const createBoard = (place: LanePlace): ComponentType<BoardProps> => ({ seats, label, children }) => (
  <LaneBoard place={place} label={label} lanes={seats.map(({ lane, ...piece }) => ({ ...piece, number: lane! }))}>{children}</LaneBoard>
);
const createPreview = (place: LanePlace) => ({ size }: { size: number }) => <LanePreview place={place} lanes={size} />;

const LaneSheets = (props: SheetsProps) => <PlanSheets {...props} laneHeader="Raia" lanes={listLanes(props.size)} columns={['Tempo', 'Observação']} />;

const LANES: Omit<PlanBoard, 'words' | 'surface' | 'pose' | 'size' | 'Board' | 'Preview'> = {
  text: HEAT_TEXT,
  getLanes: listLanes,
  getFillOrder: getCenterLanes,
  getStartText: (count, size) => `Com ${size} raias, ${Math.ceil(count / size) === 1 ? 'é' : 'são'} ${countNoun(Math.ceil(count / size), HEAT_TEXT.turn)}.`,
  Sheets: LaneSheets,
  FinalPicker,
};
const SIZE = { title: 'Quantas raias dá para usar?', unit: 'raias', min: 2, max: 10 };
const getWords = (isTeam: boolean): Omit<PlanBoard['words'], 'waiting'> => ({
  help: `Toque em uma ${isTeam ? 'equipe' : 'pessoa'} e depois na raia.`,
  complete: isTeam ? 'Toda equipe tem raia' : 'Todo mundo tem raia',
  without: 'sem raia',
  takeOut: 'Tirar da raia',
  draw: 'Sortear as raias',
});

const POOL = { ...LANES, waiting: 'Na borda, sem raia', surface: 'pool', pose: 'swim', Board: createBoard('pool'), Preview: createPreview('pool') } as const;
const TRACK = { ...LANES, waiting: 'Na beira da pista, sem raia', surface: 'track', pose: 'stand', Board: createBoard('track'), Preview: createPreview('track') } as const;

/** Corrida e natação: quem vai em cada bateria e em que raia */
export function RacePlanner(props: PlannerProps) {
  const { lanes } = getHeatSettings(props.fields);
  const { waiting, ...board } = getModalityVenue(props.modality, props.fields) === 'pool' ? POOL : TRACK;
  const words = { ...getWords(isTeamModality(props.modality)), waiting };
  return <BoardPlanner {...props} board={{ ...board, words, size: { initial: lanes || 8, question: SIZE } }} />;
}
