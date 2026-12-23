import { type ComponentType, useMemo } from 'react';
import { FieldQueue, getQueueSurface, QueuePreview } from '@/components/venue/FieldQueue';
import type { MarkPlace } from '@/components/venue/MarksVenue';
import { isTeamModality } from '@/hooks/useEventModalities';
import { fillHeats, type FillOptions, getHeatNumbers, getHeatRunners, isDone, listLanes, type Place } from '@/lib/heats';
import { formatBar, getHeightField } from '@/lib/heights';
import { countNoun, GROUP_TEXT } from '@/lib/planText';
import { getCalculation } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { BoardProps, PlanBoard, PlannerProps, SheetsProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { PlanSheets } from './PlanSheets';

/** Até aqui é uma fila só. Com mais gente, espera-se demais entre uma tentativa e outra. */
const GROUP_SIZE = 12;
const HEIGHT_COLUMNS = 10;

/** Quem chega depois vai para o fim: do último grupo sem marca ou, se todos já começaram, do último */
export function fillQueue(options: FillOptions): Place[] {
  const { runners, people } = options;
  const heats = getHeatNumbers(runners);
  if (heats.length === 0) return fillHeats(options);
  const heat = heats.filter(number => !getHeatRunners(runners, number).some(isDone)).at(-1) ?? heats.at(-1)!;
  const last = Math.max(0, ...getHeatRunners(runners, heat).map(({ lane }) => lane ?? 0));
  return people.map(({ id }, index) => ({ id, heat, lane: last + index + 1 }));
}

/** O que o juiz escreve na folha: as tentativas ou as alturas da barra */
function getColumns(fields: CampoModelo[]): string[] {
  const bar = getHeightField(fields)?.metadados?.barra;
  const columns = bar
    ? listLanes(HEIGHT_COLUMNS).map(number => formatBar(bar.inicio + (number - 1) * bar.sobe).replace(' m', ''))
    : getCalculation(fields)?.parts.map((_, index) => `${index + 1}ª`) ?? [];
  return [...columns, 'Melhor'];
}

const createSheets = (columns: string[]): ComponentType<SheetsProps> => props =>
  <PlanSheets {...props} text={GROUP_TEXT} laneHeader="Vez" columns={columns} isLandscape={columns.length > 5} />;

const createBoard = (place: MarkPlace): ComponentType<BoardProps> => ({ seats, label, children }) => (
  <FieldQueue place={place} label={label} lanes={seats.map(({ lane, ...piece }) => ({ ...piece, number: lane! }))}>{children}</FieldQueue>
);

const getStartText = (count: number, size: number) =>
  count > size ? `Com ${size} de cada vez, são ${countNoun(Math.ceil(count / size), GROUP_TEXT.turn)}.` : 'Todo mundo na mesma fila.';

const QUEUE = {
  text: GROUP_TEXT, pose: 'stand', queue: 'closed', borrowsTurn: true, getLanes: listLanes, fill: fillQueue, getStartText,
} satisfies Partial<PlanBoard>;
const SIZE = { title: 'Quantas pessoas de cada vez?', unit: 'de cada vez', hint: 'Se passar disso, a prova se divide em grupos.', min: 4, max: 20 };

/** Saltos e lançamentos: a ordem de chamada, em uma fila de frente para o lugar da prova */
export function FieldPlanner(props: PlannerProps) {
  const { modality, fields, entrants } = props;
  const count = entrants.length;
  const place = (getModalityVenue(modality, fields) as MarkPlace | null) ?? 'sector';
  const columns = getColumns(fields).join('|');
  // Peça nova a cada desenho recomeçaria a tela, e a folha seria impressa duas vezes
  const board = useMemo((): PlanBoard => {
    const isTeam = isTeamModality(modality);
    return {
      ...QUEUE,
      surface: getQueueSurface(place),
      words: {
        help: `Toque em uma ${isTeam ? 'equipe' : 'pessoa'} e depois na vez dela.`,
        waiting: 'Ainda sem vez',
        complete: isTeam ? 'Toda equipe tem vez' : 'Todo mundo tem vez',
        without: 'sem vez',
        takeOut: 'Tirar da fila',
        draw: 'Sortear a ordem',
        putHere: 'Colocar no fim',
      },
      size: { initial: GROUP_SIZE, question: count > GROUP_SIZE ? SIZE : undefined },
      Board: createBoard(place),
      Preview: ({ size }) => <QueuePreview place={place} size={Math.min(size, count)} />,
      Sheets: createSheets(columns.split('|')),
    };
  }, [modality, place, count, columns]);
  return <BoardPlanner {...props} board={board} />;
}
