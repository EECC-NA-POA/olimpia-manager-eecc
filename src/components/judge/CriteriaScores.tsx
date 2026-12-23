import { useMemo, useState } from 'react';
import { ClipboardPen, PlayCircle } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getTeamColors } from '@/components/venue/Piece';
import { StageScene, StageSign } from '@/components/venue/StageScene';
import { goBackScreens } from '@/hooks/useBackButton';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useScoreQueue } from '@/hooks/useScoreQueue';
import { countEntrants } from '@/lib/planText';
import { getHeatSettings, getScoringFields } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import { MAX_CRITERIA } from '@/lib/templates/criteria';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { getCriteria, getKeypadMarks, isBlind, OWN_SHEET } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import { ConfirmScores } from './ConfirmScores';
import { describeEntry, getCriteriaEntries, isSheetDone, toCast } from './criteriaEntries';
import { CriteriaLauncher } from './CriteriaLauncher';
import { CriteriaPicker } from './CriteriaPicker';
import { DefaultScores } from './DefaultScores';
import type { LauncherProps } from './launchers';
import { SheetMarks } from './SheetMarks';

/** Na URL, o voltar do celular fecha a tela de lançar */
const LAUNCH_PARAM = 'lancar';
const LIVE = 'ao-vivo';
const PAPER = 'papel';

/** Regra antiga com baterias, com campo a mais ou com nota até 100 não cabe nas teclas: fica com a ficha de sempre */
const fitsKeypad = (fields: CampoModelo[]) => {
  const parts = getCriteria(fields)?.parts;
  return !!parts && parts.length <= MAX_CRITERIA && getScoringFields(fields).length === parts.length + 1
    && !getHeatSettings(fields).enabled && parts.every(getKeypadMarks);
};

export const CriteriaScores = (props: LauncherProps) =>
  fitsKeypad(props.context.modelFields) ? <JudgeSheet {...props} /> : <DefaultScores {...props} />;

/** O que este jurado já avaliou, e as telas de dar nota na hora ou passar do papel. Nunca mostra a nota de outro jurado. */
function JudgeSheet({ eventId, judgeId, modality, canEdit, context, entrants }: LauncherProps) {
  const { modelId, modelFields, fields, scores } = context;
  const [seesNames, setSeesNames] = useState(false);
  /** Quem o jurado tocou na lista, para corrigir */
  const [personId, setPersonId] = useState<string>();
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const { waiting } = useScoreQueue();

  const place = getModalityVenue(modality, modelFields) as CriteriaVenue | null;
  const isWork = isWorkVenue(place);
  const isTeam = isTeamModality(modality);
  const queued = useMemo(() => waiting.filter(({ modalityId }) => modalityId === modality.id), [waiting, modality.id]);
  const hidesNames = isBlind(modelFields) && !seesNames;
  const entries = useMemo(
    () => getCriteriaEntries({ entrants, scores, modelFields, judgeId, queued, hidesNames }),
    [entrants, scores, modelFields, judgeId, queued, hidesNames],
  );
  const getColor = useMemo(() => getTeamColors(entrants.map(({ branchName }) => branchName)), [entrants]);

  const withPeople = entries.filter(({ athleteIds }) => athleteIds.length > 0);
  const ready = hidesNames ? withPeople.filter(({ number }) => number !== null) : withPeople;
  const withoutPeople = entries.length - withPeople.length;
  const withoutNumber = withPeople.length - ready.length;
  const open = ready.filter(entry => !isSheetDone(entry, OWN_SHEET, modelFields));
  const [current, next] = open;

  const launchMode = params.get(LAUNCH_PARAM);
  const openLauncher = (mode: string, id?: string) => {
    setPersonId(id);
    setParams({ ...Object.fromEntries(params), [LAUNCH_PARAM]: mode }, { state: { launched: true } });
  };
  const closeLauncher = () => {
    if (state?.launched) return goBackScreens();
    const { [LAUNCH_PARAM]: _mode, ...rest } = Object.fromEntries(params);
    setParams(rest, { replace: true });
  };

  if (ready.length === 0) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="overflow-hidden rounded-2xl"><StageScene place={place} cast={[]} /></div>
        {withPeople.length === 0
          ? <p className="text-lg font-semibold">As equipes ainda não têm atletas. Avise a organização.</p>
          : (
            <>
              <p className="text-lg font-semibold">Falta numerar os trabalhos. Avise a organização.</p>
              <p>Aqui o jurado vê só o número, e não o nome de quem fez.</p>
              <Button variant="outline" size="lg" className="w-full text-base" onClick={() => setSeesNames(true)}>Ver pelos nomes</Button>
            </>
          )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="rounded-2xl border bg-card p-3 sm:p-4">
        <div className="overflow-hidden rounded-xl">
          <StageScene place={place} cast={current ? toCast(current, getColor) : []} queue={next && toCast(next, getColor).slice(0, 1)} hasDone={open.length < ready.length} />
          {current && <StageSign place={place} number={current.number} name={current.name} next={next && `Depois: ${describeEntry(next)}`} />}
        </div>
        <p className="mt-4 text-lg font-semibold">
          {open.length === 0 ? 'Você avaliou todos' : `Você avaliou ${ready.length - open.length} de ${ready.length}`}
        </p>
        {canEdit && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button size="lg" className="h-14 text-base" onClick={() => openLauncher(LIVE)}>
              <PlayCircle className="mr-2 h-5 w-5" />
              Dar nota agora
            </Button>
            <Button size="lg" variant="outline" className="h-14 text-base" onClick={() => openLauncher(PAPER)}>
              <ClipboardPen className="mr-2 h-5 w-5" />
              Passar do papel
            </Button>
          </div>
        )}
      </div>
      {withoutNumber > 0 && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{withoutNumber === 1 ? '1 trabalho está' : `${withoutNumber} trabalhos estão`} sem número. Avise a organização.</p>}
      {withoutPeople > 0 && <p className="rounded-xl bg-amber-50 p-3 text-amber-900">{countEntrants(withoutPeople, isTeam)} sem atletas. Avise a organização.</p>}

      {canEdit && queued.length === 0 && (
        <ConfirmScores
          eventId={eventId}
          modalityId={modality.id}
          judgeId={judgeId}
          context={getModalityLabel(modality)}
          fields={fields}
          renderScore={values => <SheetMarks values={values} modelFields={modelFields} isWork={isWork} />}
          entries={ready.map(({ entrant, number, name, scores: mine }) => ({ id: entrant.id, name: hidesNames || number === null ? name : `${number}. ${name}`, scores: mine }))}
        />
      )}

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">As suas notas</h3>
        <CriteriaPicker
          entries={ready}
          sheet={OWN_SHEET}
          modelFields={modelFields}
          isWork={isWork}
          onPick={canEdit ? id => openLauncher(LIVE, id) : undefined}
        />
      </section>

      {canEdit && (launchMode === LIVE || launchMode === PAPER) && (
        <CriteriaLauncher
          judgeId={judgeId}
          modality={modality}
          modelId={modelId}
          modelFields={modelFields}
          place={place}
          entries={ready}
          getColor={getColor}
          isPaper={launchMode === PAPER}
          personId={personId}
          onClose={closeLauncher}
        />
      )}
    </div>
  );
}
