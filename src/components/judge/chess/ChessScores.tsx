import { useState } from 'react';
import { ClipboardPen, ListOrdered, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { getNextRound, getTournamentFormat, isRoundConfirmed } from '@/lib/boardGames';
import { readHeatPlan } from '@/lib/heats';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { ChessVenue } from '@/lib/venues';
import { DefaultScores } from '../DefaultScores';
import type { LauncherProps } from '../launchers';
import { ChessLauncher } from './ChessLauncher';
import { useTournament } from './useTournament';

const LIVE = 'ao-vivo';
const PAPER = 'papel';

/** Em que ponto o torneio está, em um título e uma frase */
function describeState({ tournament, settings, hasClosed }: ReturnType<typeof useTournament>, isSeated: boolean): [string, string] {
  const { rounds } = tournament;
  const current = rounds.at(-1);
  const played = rounds.length === 1 ? '1 rodada' : `${rounds.length} rodadas`;
  if (!current) return ['Rodada 1', isSeated ? 'As mesas já estão montadas.' : 'Ninguém montou as mesas. O sorteio sai quando você abrir.'];
  if (hasClosed) return ['Acabou', `Foram ${played}.`];
  const missing = current.games.filter(({ outcome }) => outcome === null).length;
  const hasNext = getNextRound(tournament, settings, { added: [], removed: [] }) !== null;
  return [
    `Rodada ${rounds.length} de ${getTournamentFormat(tournament, settings).rounds}`,
    missing > 0 ? missing === 1 ? 'Falta 1 mesa.' : `Faltam ${missing} mesas.`
      : !isRoundConfirmed(current) ? 'Todas as mesas acabaram. Falta conferir.'
      : hasNext ? `Conferida. Falta mostrar a rodada ${rounds.length + 1}.`
      : 'Falta encerrar.',
  ];
}

/** Xadrez e dama para o juiz. Em equipe, ou com o evento encerrado, fica a ficha que serve para todas. */
export const ChessScores = (props: LauncherProps) =>
  isTeamModality(props.modality) || !props.canEdit ? <DefaultScores {...props} /> : <TournamentPage {...props} />;

function TournamentPage(props: LauncherProps) {
  const { modality, context: { modelFields } } = props;
  const panel = useUrlPanel('lancar');
  const state = useTournament(props);
  const { tournament, resultKey, view, hasClosed } = state;
  const hasStarted = tournament.rounds.length > 0;
  /** Quem só tem os pontos do fim não precisa das rodadas */
  const [isTotalOnly, setIsTotalOnly] = useState(() => !hasStarted && view.some(({ values }) => values[resultKey]));
  const venue: ChessVenue = getModalityVenue(modality, modelFields) === 'checkers' ? 'checkers' : 'chess';
  const [title, text] = describeState(state, !!readHeatPlan(modelFields)?.places.length);

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl bg-card p-4 shadow-[0_0_0_1.5px_#CFD6D2,0_5px_0_1px_#C3CCC7]">
        <div className="flex items-center gap-3">
          <ModalityMini modality={modality} fields={modelFields} />
          <div className="min-w-0">
            <p className="font-display text-[28px] font-bold leading-8 text-olimpics-green-deep">{title}</p>
            <p>{text}</p>
          </div>
        </div>
        {hasClosed ? (
          <Button size="lg" className="h-14 w-full text-base" onClick={() => panel.open(LIVE)}>
            <ListOrdered className="mr-2 h-5 w-5" />
            Ver quem ganhou
          </Button>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <Button size="lg" className="h-14 text-base" onClick={() => panel.open(LIVE)}>
              <PlayCircle className="mr-2 h-5 w-5" />
              Lançar na hora da prova
            </Button>
            <Button size="lg" variant="outline" className="h-14 text-base" onClick={() => panel.open(PAPER)}>
              <ClipboardPen className="mr-2 h-5 w-5" />
              Passar do papel
            </Button>
          </div>
        )}
        {!hasStarted && !isTotalOnly && (
          <Button variant="ghost" className="h-12 w-full text-base underline" onClick={() => setIsTotalOnly(true)}>Lançar só o total de cada um</Button>
        )}
      </div>
      {!hasStarted && isTotalOnly && <DefaultScores {...props} />}
      {(panel.value === LIVE || panel.value === PAPER) && (
        <ChessLauncher {...props} {...state} venue={venue} byPaper={panel.value === PAPER} onClose={panel.close} />
      )}
    </div>
  );
}
