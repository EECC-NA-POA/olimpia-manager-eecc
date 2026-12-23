import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { SeriesTable } from '@/components/venue/SeriesTable';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useQueuedScores } from '@/hooks/useScoreQueue';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { byNumber } from '@/lib/callOrder';
import { getRunnerId } from '@/lib/heats';
import { countNoun } from '@/lib/planText';
import { isConfirmed } from '@/lib/scoring';
import type { Shooter } from '@/lib/targetLaunch';
import { getTargetWords } from '@/lib/targets';
import { DefaultScores } from '../DefaultScores';
import { LaunchButtons } from '../LaunchButtons';
import type { LauncherProps } from '../launchers';
import { hasTwoAnswers } from '../readScore';
import { ScoreDetails } from '../ScoreDetails';
import { ScoreList, type ScoreListEntry } from '../ScoreList';
import { tapGuard } from '../tapGuard';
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
  return launch ? <ShooterList {...props} launch={launch} /> : <DefaultScores {...props} />;
}

function ShooterList({ eventId, judgeId, modality, canEdit, context, launch }: LauncherProps & { launch: TargetLaunch }) {
  const { fields, modelFields, scores } = context;
  const { shooters, calculation, rules } = launch;
  const queued = useQueuedScores(modality.id);
  /** Evento encerrado: as séries da pessoa, só para ler */
  const reader = useUrlPanel('nota');
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const modalityName = getModalityLabel(modality);
  const launchMode = params.get(LAUNCH_PARAM);
  const openLauncher = (mode: string, personId?: string) =>
    setParams({ ...Object.fromEntries(params), [LAUNCH_PARAM]: mode, ...(personId && { [PERSON_PARAM]: personId }) }, { state: { launched: true } });
  const closeLauncher = () => {
    if (state?.launched) return navigate(-1);
    const { [LAUNCH_PARAM]: _mode, [PERSON_PARAM]: _person, ...rest } = Object.fromEntries(params);
    setParams(rest, { replace: true });
  };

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
      score: isScored ? { main: String(total), situation, rest: '' } : null,
      isMine: own.length > 0,
      isConfirmed: all.length > 0 && all.every(({ values }) => isConfirmed(values)),
      isWaiting: isWaiting(id),
      hasTwoAnswers: isDoubtful,
      note: isDoubtful ? 'Outro juiz lançou um valor diferente. Aqui vale o seu.' : own.length === 0 && others.length > 0 ? 'Nota de outro juiz' : null,
      onOpen: canEdit ? () => openLauncher(PAPER, id) : isScored ? () => reader.open(id) : undefined,
    };
  });
  const read = canEdit ? undefined : shooters.find(({ id }) => id === reader.value);

  return (
    <div className="space-y-4">
      {canEdit && <LaunchButtons onLive={() => openLauncher(LIVE)} onPaper={() => openLauncher(PAPER)} />}
      <div {...tapGuard}>
        <ScoreList
          eventId={eventId}
          modalityId={modality.id}
          judgeId={judgeId}
          context={modalityName}
          fields={fields}
          modelFields={modelFields}
          entries={entries}
          canEdit={canEdit}
          waitingCount={entries.filter(entry => entry.isWaiting).length}
        />
        {read && (
          <ScoreDetails title={[read.number && `Nº ${read.number}`, read.name].filter(Boolean).join(', ')} context={modalityName} onClose={reader.close}>
            <SeriesTable rules={rules} calculation={calculation} values={read.values} />
          </ScoreDetails>
        )}
      </div>
      {canEdit && launchMode === LIVE && <TargetLauncher launch={launch} modalityName={modalityName} onClose={closeLauncher} />}
      {canEdit && launchMode === PAPER && <TargetPaper launch={launch} modalityName={modalityName} personId={params.get(PERSON_PARAM) ?? undefined} onClose={closeLauncher} />}
    </div>
  );
}
