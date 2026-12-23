import { type ComponentType, useMemo } from 'react';
import { LaneBoard, type LanePlace, LanePreview } from '@/components/venue/LaneBoard';
import { RelayLegs, RelayPreview, RelayTrack } from '@/components/venue/RelayTrack';
import { StartBoard, WavePreview } from '@/components/venue/StartBoard';
import { isTeamModality } from '@/hooks/useEventModalities';
import { getCenterLanes, listLanes } from '@/lib/heats';
import { countNoun, getPlanText, HEAT_TEXT, type PlanText } from '@/lib/planText';
import { describeWaves, getSavedStart } from '@/lib/raceStart';
import { getLegNames, getLegs, getTeamSize } from '@/lib/relay';
import { getHeatSettings } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { RaceVenue } from '@/lib/venues';
import type { BoardProps, PlanBoard, PlannerProps, SheetsProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { FinalPicker } from './FinalPicker';
import { PlanSheets } from './PlanSheets';
import { RelayOrder } from './RelayOrder';
import { StartGroupNote } from './StartGroupNote';
import { StartSheets } from './StartSheets';
import { TogetherPlan } from './TogetherPlan';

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

/** Uma equipe por raia, com as pessoas na ordem em que correm */
function getRelayBoard(place: LanePlace, legCount: number): Pick<PlanBoard, 'Board' | 'Preview' | 'Below' | 'getDetail'> {
  return {
    Board: ({ seats, label, children }) => (
      <RelayTrack place={place} legCount={legCount} label={label} lanes={seats.map(({ lane, ...piece }) => ({ ...piece, number: lane! }))}>{children}</RelayTrack>
    ),
    Preview: ({ size }) => <RelayPreview place={place} lanes={size} />,
    Below: props => <RelayOrder {...props} place={place} legCount={legCount} />,
    getDetail: (team, plan) => {
      const legs = getLegs(team, plan, legCount);
      const names = getLegNames(legs.flatMap(leg => leg ?? []));
      return names.length === 0 ? 'Falta a ordem' : <RelayLegs names={legs.map(leg => leg && names.shift()!)} />;
    },
  };
}

const WAITING: Partial<Record<RaceVenue, string>> = { pool: 'Na borda', track: 'Na beira da pista', open: 'Na areia', trail: 'Fora da trilha' };
/** De 1 em 1 no ciclismo: cada um larga sozinho, contra o relógio. Nas outras, a turma é grande. */
const getWaveSize = (venue: RaceVenue | null, count: number) => venue === 'bike'
  ? { initial: 1, min: 1, max: 50, step: 1 }
  : { initial: Math.min(30, Math.max(5, Math.ceil(count / 10) * 5)), min: 5, max: 50, step: 5 };

function getWavesBoard({ venue, text, count, isTeam, Below }: { venue: RaceVenue | null; text: PlanText; count: number; isTeam: boolean; Below: PlanBoard['Below'] }): PlanBoard {
  const { turn } = text;
  const { initial, ...limits } = getWaveSize(venue, count);
  return {
    text,
    surface: 'track',
    pose: 'stand',
    words: {
      help: `Toque em uma ${isTeam ? 'equipe' : 'pessoa'} e depois na ${turn.one}.`,
      waiting: `${(venue && WAITING[venue]) ?? 'Na calçada'}, sem ${turn.one}`,
      complete: `${isTeam ? 'Toda equipe' : 'Todo mundo'} tem ${turn.one}`,
      without: `sem ${turn.one}`,
      takeOut: `Tirar da ${turn.one}`,
      draw: `Sortear as ${turn.many}`,
      putHere: 'Pôr aqui',
    },
    size: { initial, question: { title: `Quantas ${isTeam ? 'equipes' : 'pessoas'} em cada ${turn.one}?`, unit: `por ${turn.one}`, ...limits } },
    getLanes: () => null,
    getStartText: (total, size) => describeWaves(total, size, text, isTeam),
    Board: ({ seats, label, children }) => <StartBoard venue={venue} people={seats} label={label}>{children}</StartBoard>,
    Preview: ({ size }) => <WavePreview venue={venue} size={size} />,
    Sheets: props => <StartSheets {...props} text={text} />,
    Below,
    FinalPicker,
  };
}

/** Corrida, natação e prova de rua: quem vai em cada bateria e em que raia, ou em que onda */
export function RacePlanner(props: PlannerProps) {
  const { eventId, modality, fields, entrants } = props;
  const start = getSavedStart(modality, fields);
  const isTeam = isTeamModality(modality);
  const venue = getModalityVenue(modality, fields) as RaceVenue | null;
  const lanes = getHeatSettings(fields).lanes || 8;
  const legCount = getTeamSize(fields);
  const { turn: { one: turn } } = getPlanText(fields);
  const count = start === 'lanes' ? 0 : entrants.length;
  // Só muda com a regra: um desenho novo a cada gravação fecharia o que está aberto embaixo dele
  const board = useMemo((): PlanBoard => {
    if (start !== 'lanes') {
      return getWavesBoard({
        venue, text: getPlanText(fields), count, isTeam, Below: () => <StartGroupNote eventId={eventId} modalityId={modality.id} />,
      });
    }
    const { waiting, ...place } = venue === 'pool' ? POOL : TRACK;
    return {
      ...place,
      ...(isTeam && getRelayBoard(venue === 'pool' ? 'pool' : 'track', legCount)),
      words: { ...getWords(isTeam), waiting },
      size: { initial: lanes, question: SIZE },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, venue, turn, isTeam, lanes, legCount, count, eventId, modality.id]);

  return start === 'single' ? <TogetherPlan {...props} venue={venue} /> : <BoardPlanner {...props} board={board} />;
}
