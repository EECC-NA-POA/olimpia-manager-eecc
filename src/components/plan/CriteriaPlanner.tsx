import { type ComponentType, useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getTeamColors } from '@/components/venue/Piece';
import { StageBoard } from '@/components/venue/StageBoard';
import { isTeamModality } from '@/hooks/useEventModalities';
import type { Score } from '@/lib/api/scores';
import { fillOrder, getRaceScores, listLanes } from '@/lib/heats';
import { countEntrants, getOrderText } from '@/lib/planText';
import { SITUATION_KEY } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { describeVotes, getCriteria, getPanelScore, isBlind, type PanelScore } from '@/lib/votes';
import type { BoardProps, PlanBoard, PlannerProps } from './board';
import { BoardPlanner } from './BoardPlanner';
import { CriteriaRanking } from './CriteriaRanking';
import { CriteriaSheets } from './CriteriaSheets';
import { JudgesDialog } from './JudgesDialog';

const PAGE = 8;
const EMPTY = listLanes(3).map(number => ({ number }));

const createBoard = (place: CriteriaVenue | null, isTeam: boolean, note?: string): ComponentType<BoardProps> => ({ seats, label, children }) => (
  <StageBoard place={place} label={label} isTeam={isTeam} note={note} seats={seats.map(({ lane, ...piece }) => ({ ...piece, number: lane! }))}>{children}</StageBoard>
);
const createPreview = (place: CriteriaVenue | null, isTeam: boolean) => () => (
  <div className="mx-auto w-full max-w-[21rem]" aria-hidden><StageBoard place={place} label="" isTeam={isTeam} seats={EMPTY} /></div>
);

const hasEnded = ({ average, situation }: PanelScore) => !!average || !!situation;

/** Provas de banca: a ordem de quem se apresenta, ou o número de cada trabalho escrito ou exposto */
export function CriteriaPlanner(props: PlannerProps) {
  const { modality, fields, entrants, scores } = props;
  /** De quem é a mesa dos jurados aberta */
  const [openId, setOpenId] = useState<string | null>(null);
  const [showsRanking, setShowsRanking] = useState(false);

  const venue = getModalityVenue(modality, fields) as CriteriaVenue | null;
  const isWork = isWorkVenue(venue);
  const isTeam = isTeamModality(modality);
  const hidesNames = isBlind(fields);
  const panels = useMemo(
    () => new Map(entrants.map(entrant => [entrant.id, getPanelScore(getRaceScores(scores, [entrant]), fields)])),
    [entrants, scores, fields],
  );
  const missing = [...panels.values()].filter(panel => !hasEnded(panel)).length;
  const hasStarted = [...panels.values()].some(({ votes }) => votes.length > 0);

  // Só nascem de novo quando o desenho muda: senão, a cada gravação o foco do teclado se perderia
  const note = isWork ? `Escreva este número no trabalho${hidesNames ? ', sem o nome' : ''}` : undefined;
  const Board = useMemo(() => createBoard(venue, isTeam, note), [venue, isTeam, note]);
  const Preview = useMemo(() => createPreview(venue, isTeam), [venue, isTeam]);
  const Below = useMemo(() => () => hasStarted && (
    missing === 0 ? (
      <Button size="lg" className="w-full text-base" onClick={() => setShowsRanking(true)}>
        <Trophy className="mr-2 h-5 w-5" />
        Ver classificação
      </Button>
    ) : <p className="rounded-xl bg-muted p-3">A classificação aparece aqui quando todos os jurados derem nota. {missing === 1 ? 'Falta' : 'Faltam'} {countEntrants(missing, isTeam)}.</p>
  ), [hasStarted, missing, isTeam]);

  const board: PlanBoard = {
    title: isWork ? 'Número dos trabalhos' : 'Ordem de apresentação',
    text: getOrderText(venue),
    words: {
      help: `Toque em uma ${isTeam ? 'equipe' : 'pessoa'} e depois no número.`,
      waiting: 'Ainda sem número',
      complete: isTeam ? 'Todas têm número' : 'Todos têm número',
      without: 'sem número',
      takeOut: 'Tirar o número',
      draw: isWork ? 'Sortear os números' : 'Sortear a ordem',
    },
    surface: venue === 'mic' || !venue ? 'stage' : venue,
    pose: 'stand',
    size: { initial: entrants.length },
    getLanes: listLanes,
    getStartText: () => isWork
      ? `Cada trabalho ganha um número${hidesNames ? ', e o jurado não vê o nome' : ''}.`
      : `Uma ${isTeam ? 'equipe' : 'pessoa'} de cada vez, na ordem do sorteio.`,
    Board,
    Preview,
    Sheets: CriteriaSheets,
    Below,
    getDetail: ({ id }) => {
      const panel = panels.get(id)!;
      return hasEnded(panel) ? undefined : describeVotes(panel) ?? undefined;
    },
    onOpen: setOpenId,
    queue: 'numbered',
    isSingleTurn: true,
    pageSize: PAGE,
    borrowsTurn: true,
    fill: fillOrder,
  };

  /** Uma nota por pessoa, com a média no lugar do resultado: é o que a tela de montar sabe ler */
  const panelScores = entrants.flatMap((entrant): Score[] => {
    const { votes, average, situation } = panels.get(entrant.id)!;
    if (votes.length === 0 && !situation) return [];
    const [first] = getRaceScores(scores, [entrant]);
    return [{
      ...first,
      values: situation ? { [SITUATION_KEY]: { value: 0, text: situation } } : average ? { [getCriteria(fields)!.result.chave_campo]: average } : {},
    }];
  });
  const open = entrants.find(({ id }) => id === openId);

  return (
    <>
      <BoardPlanner {...props} scores={panelScores} board={board} />
      {open && <JudgesDialog modality={modality} fields={fields} entrant={open} panel={panels.get(open.id)!} color={getTeamColors(entrants.map(({ branchName }) => branchName))(open.branchName)} onClose={() => setOpenId(null)} />}
      {showsRanking && <CriteriaRanking entrants={entrants} panels={panels} isWork={isWork} onClose={() => setShowsRanking(false)} />}
    </>
  );
}
