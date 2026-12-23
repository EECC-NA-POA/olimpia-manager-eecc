import { useLocation, useSearchParams } from 'react-router-dom';
import { SeriesTable } from '@/components/venue/SeriesTable';
import { getDialogEntries, goBackScreens } from '@/hooks/useBackButton';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useQueuedScores } from '@/hooks/useScoreQueue';
import { useSingleTap } from '@/hooks/useSingleTap';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { byNumber } from '@/lib/callOrder';
import { getRunnerId } from '@/lib/heats';
import { countNoun } from '@/lib/planText';
import { hasExtraFields, isConfirmed } from '@/lib/scoring';
import type { Shooter } from '@/lib/targetLaunch';
import { formatPoints, getTargetWords } from '@/lib/targets';
import { DefaultScores } from '../DefaultScores';
import { LaunchButtons } from '../LaunchButtons';
import type { LauncherProps } from '../launchers';
import { LauncherWindow } from '../LauncherShell';
import { hasTwoAnswers } from '../readScore';
import { ScoreDetails } from '../ScoreDetails';
import { ScoreList, type ScoreListEntry } from '../ScoreList';
import { describeSpot } from './roundEntry';
import { TargetLauncher } from './TargetLauncher';
import { TargetPaper } from './TargetPaper';
import { type TargetLaunch, useTargetLaunch } from './useTargetLaunch';

/** Na URL, o voltar do celular fecha a tela de lançar */
const LAUNCH_PARAM = 'lancar';
const PERSON_PARAM = 'pessoa';
const LIVE = 'ao-vivo';
const PAPER = 'papel';

/** Arco, tiro ao alvo, boliche e argola: todos os turnos em uma lista só */
export function TargetScores(props: LauncherProps) {
  const launch = useTargetLaunch(props);
  // A folha só tem as séries: com mais algum campo, fica a ficha, que tem todos
  const fits = launch && !hasExtraFields(props.context.modelFields, launch.calculation.result.chave_campo);
  return fits ? <ShooterList {...props} launch={launch} /> : <DefaultScores {...props} />;
}

function ShooterList({ eventId, judgeId, modality, canEdit, context, entrants, launch }: LauncherProps & { launch: TargetLaunch }) {
  const { fields, modelFields, scores } = context;
  const { shooters, calculation, rules } = launch;
  const queued = useQueuedScores(modality.id);
  /** Evento encerrado: as séries da pessoa, só para ler */
  const reader = useUrlPanel('nota');
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();

  const modalityName = getModalityLabel(modality);
  const launchMode = params.get(LAUNCH_PARAM);
  const openLauncher = (mode: string, personId?: string) =>
    setParams({ ...Object.fromEntries(params), [LAUNCH_PARAM]: mode, ...(personId && { [PERSON_PARAM]: personId }) }, { state: { launched: true } });
  const closeLauncher = () => {
    if (state?.launched) return goBackScreens();
    const { [LAUNCH_PARAM]: _mode, [PERSON_PARAM]: _person, ...rest } = Object.fromEntries(params);
    setParams(rest, { replace: true });
  };
  const closeOnce = useSingleTap();
  /** O X volta uma tela, como o voltar do celular, e só na primeira fecha */
  const goBack = () => closeOnce(() => { if (getDialogEntries() > 0) window.history.back(); else closeLauncher(); });

  const { round } = getTargetWords(rules.venue, rules.shots);
  const isWaiting = (id: string) => queued.some(({ athleteId, teamId }) => (teamId === null ? athleteId : String(teamId)) === id);
  const hasScore = ({ series, situation, values }: Shooter) => !!situation || series.some(Boolean) || !!values[calculation.result.chave_campo];

  const entries = [...shooters].sort(byNumber).map((shooter): ScoreListEntry => {
    const { id, name, number, branchName, series, situation, total } = shooter;
    const seat = launch.findSeat(id);
    const own = launch.getOwn(id);
    const others = scores.filter(score => score.judgeId !== judgeId && getRunnerId(score) === id);
    const all = [...others, ...own];
    const isScored = hasScore(shooter);
    const done = series.filter(Boolean).length;
    const isDoubtful = hasTwoAnswers(fields, all);
    return {
      id, name, number,
      details: [
        branchName,
        seat ? describeSpot(launch, seat) : '',
        // Nota antiga pode ter só o total
        isScored && !situation && done > 0 && done < series.length ? `Fez ${done} de ${countNoun(series.length, round)}` : '',
      ],
      scores: own,
      score: isScored ? { main: formatPoints(total), situation, rest: '' } : null,
      isMine: own.length > 0,
      isConfirmed: all.length > 0 && all.every(({ values }) => isConfirmed(values)),
      isWaiting: isWaiting(id),
      hasTwoAnswers: isDoubtful,
      note: isDoubtful ? 'Outro juiz lançou um valor diferente. Aqui vale o seu.' : own.length === 0 && others.length > 0 ? 'Nota de outro juiz' : null,
      onOpen: canEdit ? () => openLauncher(PAPER, id) : isScored ? () => reader.open(id) : undefined,
    };
  });
  const noAthletes = entrants.filter(({ members }) => members?.length === 0).map(({ id, name, branchName }): ScoreListEntry => ({
    id, name, details: [branchName], scores: [], score: null, isMine: false, isConfirmed: false, isWaiting: false, hasTwoAnswers: false,
    note: 'Sem atletas: peça à organização ou à delegação para montar a equipe',
  }));
  const read = canEdit ? undefined : shooters.find(({ id }) => id === reader.value);

  return (
    <div className="space-y-4">
      {canEdit && <LaunchButtons onLive={() => openLauncher(LIVE)} onPaper={() => openLauncher(PAPER)} />}
      <ScoreList
        eventId={eventId}
        modalityId={modality.id}
        judgeId={judgeId}
        context={modalityName}
        fields={fields}
        modelFields={modelFields}
        entries={[...entries, ...noAthletes]}
        canEdit={canEdit}
        isTeam={isTeamModality(modality)}
        waitingCount={entries.filter(entry => entry.isWaiting).length}
      />
      {canEdit && (launchMode === LIVE || launchMode === PAPER) && (
        <LauncherWindow size={launchMode === PAPER ? 'xl' : 'md'} onClose={goBack}>
          {launchMode === LIVE
            ? <TargetLauncher launch={launch} modalityName={modalityName} onClose={closeLauncher} />
            : <TargetPaper launch={launch} modalityName={modalityName} personId={params.get(PERSON_PARAM) ?? undefined} onClose={closeLauncher} />}
        </LauncherWindow>
      )}
      {read && (
        <ScoreDetails title={[read.number && `Nº ${read.number}`, read.name].filter(Boolean).join(', ')} context={modalityName} onClose={reader.close}>
          <SeriesTable rules={rules} calculation={calculation} values={read.values} />
        </ScoreDetails>
      )}
    </div>
  );
}
