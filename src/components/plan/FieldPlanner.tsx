import { type ComponentType, useMemo } from 'react';
import { FieldQueue, getQueueSurface, QueuePreview } from '@/components/venue/FieldQueue';
import type { MarkPlace } from '@/components/venue/MarksVenue';
import { isTeamModality } from '@/hooks/useEventModalities';
import { fillQueue } from '@/lib/callOrder';
import { listLanes } from '@/lib/heats';
import { formatBar, getHeightField } from '@/lib/heights';
import { countNoun, GROUP_TEXT } from '@/lib/planText';
import { getHeatSpot } from '@/lib/planMerge';
import { getCalculation } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { BoardProps, PlanBoard, PlannerProps, SheetsProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { PlanSheets } from './PlanSheets';
import { bit, t, tAs } from '@/i18n/t';

/** Até aqui é uma fila só. Com mais gente, espera-se demais entre uma tentativa e outra. */
const GROUP_SIZE = 12;
const HEIGHT_COLUMNS = 10;

/** O que o juiz escreve na folha: as tentativas ou as alturas da barra */
function getColumns(fields: CampoModelo[]): string[] {
  const bar = getHeightField(fields)?.metadados?.barra;
  const columns = bar
    ? listLanes(HEIGHT_COLUMNS).map(number => formatBar(bar.inicio + (number - 1) * bar.sobe).replace(' m', ''))
    : getCalculation(fields)?.parts.map((_, index) => tAs('tentativa')`${index + 1}ª`) ?? [];
  return [...columns, t('Melhor')];
}

const createSheets = (columns: string[], hint: string): ComponentType<SheetsProps> => props =>
  <PlanSheets {...props} text={GROUP_TEXT} laneHeader={t('Vez')} columns={columns} hint={hint} isLandscape={columns.length > 4} />;

const createBoard = (place: MarkPlace): ComponentType<BoardProps> => ({ seats, label, children }) => (
  <FieldQueue place={place} label={label} lanes={seats.map(({ lane, ...piece }) => ({ ...piece, number: lane! }))}>{children}</FieldQueue>
);

const getStartText = (count: number, size: number) =>
  count > size ? t`Com ${size} de cada vez, são ${countNoun(Math.ceil(count / size), GROUP_TEXT.turn)}.` : t('Todo mundo na mesma fila.');

const QUEUE = {
  text: GROUP_TEXT, pose: 'stand', queue: 'closed', borrowsTurn: true, getLanes: listLanes, getSpot: getHeatSpot, fill: fillQueue, getStartText,
} satisfies Partial<PlanBoard>;
const SIZE = { title: t('Quantas pessoas de cada vez?'), unit: t('de cada vez'), hint: t('Se passar disso, a prova se divide em grupos.'), min: 4, max: 20 };

/** Saltos e lançamentos: a ordem de chamada, em uma fila de frente para o lugar da prova */
export function FieldPlanner(props: PlannerProps) {
  const { modality, fields, entrants } = props;
  const count = entrants.length;
  const place = (getModalityVenue(modality, fields) as MarkPlace | null) ?? 'sector';
  const columns = getColumns(fields).join('|');
  const hint = getHeightField(fields) ? t('O: passou. X: derrubou. Traço: deixou para a próxima altura.') : t('X: queimou. Traço: passou a vez.');
  // Peça nova a cada desenho recomeçaria a tela, e a folha seria impressa duas vezes
  const board = useMemo((): PlanBoard => {
    const isTeam = isTeamModality(modality);
    return {
      ...QUEUE,
      surface: getQueueSurface(place),
      words: {
        help: t`Toque em uma ${isTeam ? bit`equipe` : bit`pessoa`} e depois na vez dela.`,
        waiting: t('Ainda sem vez'),
        complete: isTeam ? t('Toda equipe tem vez') : t('Todo mundo tem vez'),
        without: t('sem vez'),
        takeOut: t('Tirar da fila'),
        draw: t('Sortear a ordem'),
        putHere: t('Colocar no fim'),
      },
      size: { initial: GROUP_SIZE, question: count > GROUP_SIZE ? SIZE : undefined },
      Board: createBoard(place),
      Preview: ({ size }) => <QueuePreview place={place} size={Math.min(size, count)} />,
      Sheets: createSheets(columns.split('|'), hint),
    };
  }, [modality, place, count, columns, hint]);
  return <BoardPlanner {...props} board={board} />;
}
