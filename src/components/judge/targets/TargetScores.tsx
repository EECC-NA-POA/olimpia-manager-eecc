import { useState } from 'react';
import { AlertTriangle, CheckCheck, ClipboardPen, Pencil, PlayCircle, Plus } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { SeriesTable } from '@/components/venue/SeriesTable';
import { getModalityLabel } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { hasConflict } from '@/lib/attempts';
import { getRunnerId } from '@/lib/heats';
import { toSentence } from '@/lib/planText';
import { getPlacementRule, getPlacements, isConfirmed } from '@/lib/scoring';
import type { Shooter } from '@/lib/targetLaunch';
import { describeTargetLane } from '@/lib/targets';
import { matchesSearch } from '@/lib/text';
import { ConfirmScores } from '../ConfirmScores';
import { DefaultScores } from '../DefaultScores';
import type { LauncherProps } from '../launchers';
import { TargetLauncher } from './TargetLauncher';
import { TargetPaper } from './TargetPaper';
import { type TargetLaunch, useTargetLaunch } from './useTargetLaunch';

const STEP = 30;
const SEARCH_FROM = 6;
/** Na URL, o voltar do celular fecha a tela de lançar */
const LAUNCH_PARAM = 'lancar';
const PERSON_PARAM = 'pessoa';
const LIVE = 'ao-vivo';
const PAPER = 'papel';

/** Arco, tiro ao alvo, boliche e argola: todos os turnos em uma lista só */
export function TargetScores(props: LauncherProps) {
  const launch = useTargetLaunch(props);
  return launch ? <ScoreList {...props} launch={launch} /> : <DefaultScores {...props} />;
}

function ScoreList({ eventId, judgeId, modality, canEdit, context, launch }: LauncherProps & { launch: TargetLaunch }) {
  const { fields, modelFields, scores } = context;
  const { shooters, calculation, rules } = launch;
  const [search, setSearch] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(STEP);
  const queue = useScoreQueue();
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

  const isWaiting = queue.waiting.some(({ modalityId }) => modalityId === modality.id);
  const getScores = (id: string) => scores.filter(score => getRunnerId(score) === id);
  const hasDoubt = (id: string) => hasConflict(getScores(id), calculation.parts);
  const rule = getPlacementRule(modelFields);
  // Dois juízes lançaram a mesma série com valores diferentes: não há como saber quem ganhou
  const placements = rule && !shooters.some(({ id }) => hasDoubt(id))
    ? getPlacements(shooters.map(({ id, values, situation }) => ({ id, saved: situation ? undefined : values[rule.key] })), rule)
    : null;
  const hasScore = ({ series, situation, values }: Shooter) => !!situation || series.some(Boolean) || (!!rule && !!values[rule.key]);
  const scoredCount = shooters.filter(hasScore).length;
  const found = shooters.filter(shooter => (!onlyMissing || !hasScore(shooter)) && (matchesSearch(shooter.name, search) || shooter.number === search.trim()));
  const hiddenCount = found.length - visibleCount;

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="lg" className="h-14 text-base" onClick={() => openLauncher(LIVE)}>
            <PlayCircle className="mr-2 h-5 w-5" />
            Lançar na hora da prova
          </Button>
          <Button size="lg" variant="outline" className="h-14 text-base" onClick={() => openLauncher(PAPER)}>
            <ClipboardPen className="mr-2 h-5 w-5" />
            Passar do papel
          </Button>
        </div>
      )}
      {canEdit && launchMode === LIVE && <TargetLauncher launch={launch} modalityName={modalityName} onClose={closeLauncher} />}
      {canEdit && launchMode === PAPER && <TargetPaper launch={launch} modalityName={modalityName} personId={params.get(PERSON_PARAM) ?? undefined} onClose={closeLauncher} />}
      {canEdit && !isWaiting && (
        <ConfirmScores
          eventId={eventId}
          modalityId={modality.id}
          judgeId={judgeId}
          context={modalityName}
          fields={fields}
          entries={shooters.map(({ id, name }) => ({ id, name, scores: getScores(id).filter(score => score.judgeId === judgeId) }))}
        />
      )}

      <div className="space-y-3">
        {shooters.length > SEARCH_FROM && (
          <SearchInput label="Buscar por nome ou número" value={search} onChange={value => { setSearch(value); setVisibleCount(STEP); }} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{scoredCount} de {shooters.length} com nota</p>
          <Button variant={onlyMissing ? 'default' : 'outline'} aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)}>
            Só quem está sem nota
          </Button>
        </div>
      </div>

      {found.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {search.trim() ? 'Ninguém encontrado com este nome ou número.' : 'Todos já estão com nota.'}
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {found.slice(0, visibleCount).map(shooter => {
            const { id, name, number, branchName } = shooter;
            const seat = launch.findSeat(id);
            const own = getScores(id).filter(score => score.judgeId === judgeId);
            const placement = placements?.get(id);
            const isScored = hasScore(shooter);
            return (
              <li key={id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold">{name}</h3>
                    <p className="text-sm text-muted-foreground">{[number && `Nº ${number}`, branchName].filter(Boolean).join(', ')}</p>
                    {seat && <p className="text-sm text-muted-foreground">Turno {seat.turn}, {describeTargetLane(rules, seat.lane)}</p>}
                  </div>
                  {placement ? <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">{placement}º lugar</span>
                    : !isScored && <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-sm">Sem nota</span>}
                </div>
                {isScored && <SeriesTable rules={rules} calculation={calculation} values={shooter.values} />}
                {hasDoubt(id) && (
                  <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    Outro juiz lançou um valor diferente. Aqui vale o seu.
                  </p>
                )}
                {own.length > 0 && own.every(({ values }) => isConfirmed(values)) && (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-green-800"><CheckCheck className="h-4 w-4 shrink-0" />Conferido</p>
                )}
                {canEdit && (
                  <Button variant="outline" className="mt-auto w-full" aria-label={`${isScored ? 'Editar a nota' : 'Dar nota'} de ${name}`} onClick={() => openLauncher(PAPER, id)}>
                    {isScored ? <Pencil className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                    {isScored ? 'Editar nota' : 'Dar nota'}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {hiddenCount > 0 && (
        <Button variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + STEP)}>Mostrar mais ({hiddenCount})</Button>
      )}
    </div>
  );
}
