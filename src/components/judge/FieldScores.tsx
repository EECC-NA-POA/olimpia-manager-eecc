import { useState } from 'react';
import { ClipboardPen, PlayCircle } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { isJump, type MarkPlace } from '@/components/venue/MarksVenue';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import type { Score } from '@/lib/api/scores';
import { getNextTurn, hasConflict, mergeJudges, rankAttempts } from '@/lib/attempts';
import { type CallGroup, getCallGroups } from '@/lib/callOrder';
import { readHeatPlan } from '@/lib/heats';
import { getHeightField, hasHeightConflict, isOut, mergeHeights, rankHeights } from '@/lib/heights';
import { countNoun, GROUP_TEXT } from '@/lib/planText';
import { getCalculation, getFieldFormat } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { HeightVenue } from '@/lib/venues';
import type { CampoModelo } from '@/types/dynamicScoring';
import { AthleteScores } from './AthleteScores';
import { AttemptLauncher } from './AttemptLauncher';
import { DefaultScores } from './DefaultScores';
import type { NextStep } from './Finished';
import { type GroupOption, GroupPicker } from './GroupPicker';
import { HeightLauncher } from './HeightLauncher';
import type { LauncherProps } from './launchers';
import { LauncherShell } from './LauncherShell';
import { type MarkEntry, useMarks } from './useMarks';

/** Na URL, o voltar do celular fecha a tela de lançar */
const LAUNCH_PARAM = 'lancar';
const LIVE = 'ao-vivo';
const PAPER = 'papel';
/** Também na URL: recarregar continua no mesmo grupo */
const GROUP_PARAM = 'grupo';
const FINAL = 'final';

const listValues = (scores: Score[]) => scores.map(({ values }) => values);
const mergeHeightScores = (others: Score[], own: Score['values']) => mergeHeights([...listValues(others), own]);

/** A colocação, de todos os grupos juntos. Nula quando os juízes não concordam. */
function rank(fields: CampoModelo[], entries: { id: string; scores: Score[] }[]): Map<string, number> | null {
  if (getHeightField(fields)) {
    if (entries.some(({ scores }) => hasHeightConflict(listValues(scores)))) return null;
    return rankHeights(entries.map(({ id, scores }) => ({ id, values: mergeHeightScores(scores, {}) })));
  }
  const calculation = getCalculation(fields)!;
  if (entries.some(({ scores }) => hasConflict(scores, calculation.parts))) return null;
  return rankAttempts(entries.map(({ id, scores }) => ({ id, values: mergeJudges(scores, {}) })), calculation);
}

/** Saltos e lançamentos: a lista de quem compete e a chamada, na ordem que a organização montou */
export function FieldScores(props: LauncherProps) {
  const { eventId, judgeId, modality, canEdit, context: { fields } } = props;
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [editingId, setEditingId] = useState<string | null>(null);
  const isHeight = !!getHeightField(fields);
  const calculation = getCalculation(fields);
  const isMeasured = calculation?.type === 'maior' && getFieldFormat(calculation.result) === 'distancia';
  // Regra mexida campo por campo pode ter ficado sem as tentativas
  if (isTeamModality(modality) || (!isHeight && !isMeasured)) return <DefaultScores {...props} />;

  const { [LAUNCH_PARAM]: mode, [GROUP_PARAM]: group, ...rest } = Object.fromEntries(params);
  const open = (value: string) => setParams({ ...rest, [LAUNCH_PARAM]: value }, { state: { launched: true } });
  const close = () => {
    if (state?.launched) navigate(-1);
    else setParams(rest, { replace: true });
  };

  return (
    <>
      <AthleteScores
        eventId={eventId}
        judgeId={judgeId}
        modalityId={modality.id}
        modalityName={getModalityLabel(modality)}
        canEdit={canEdit}
        rank={entries => rank(fields, entries)}
        onEdit={isHeight ? setEditingId : undefined}
      >
        {canEdit && (
          <div className="space-y-3 rounded-xl border-2 border-primary/40 bg-card p-4">
            <p><strong>Uma pessoa por vez.</strong> {isHeight ? 'Diga se passou ou derrubou e a próxima já aparece.' : 'Digite a medida e a próxima já aparece.'}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button size="lg" className="h-14 px-3 text-base" onClick={() => open(LIVE)}>
                <PlayCircle className="mr-2 h-5 w-5" />
                Lançar na hora da prova
              </Button>
              <Button size="lg" variant="outline" className="h-14 px-3 text-base" onClick={() => open(PAPER)}>
                <ClipboardPen className="mr-2 h-5 w-5" />
                Passar do papel
              </Button>
            </div>
          </div>
        )}
      </AthleteScores>
      {canEdit && (editingId || mode === LIVE || mode === PAPER) && (
        <FieldLauncher
          key={editingId ?? mode}
          {...props}
          isPaper={mode === PAPER}
          editing={editingId ?? undefined}
          group={group}
          onGroup={value => setParams({ ...rest, [LAUNCH_PARAM]: mode, [GROUP_PARAM]: value }, { replace: true, state })}
          onClose={editingId ? () => setEditingId(null) : close}
        />
      )}
    </>
  );
}

interface FieldLauncherProps extends LauncherProps {
  isPaper: boolean;
  /** Só corrigir esta pessoa */
  editing?: string;
  /** O número do grupo, ou "final" */
  group?: string;
  onGroup: (group: string) => void;
  onClose: () => void;
}

/** Escolhe o grupo e abre a tela do salto, do lançamento ou da barra */
function FieldLauncher({ judgeId, modality, context, entrants, isPaper, editing, group, onGroup, onClose }: FieldLauncherProps) {
  const { modelId, modelFields, fields, scores } = context;
  // A ordem de quando a tela abriu: se mudasse no meio, o juiz chamaria alguém duas vezes
  const [groups] = useState(() => getCallGroups(entrants, readHeatPlan(modelFields)));
  const heightField = getHeightField(fields);
  const calculation = getCalculation(fields);
  const marks = useMarks({
    judgeId, modelId, fields, modalityId: modality.id,
    people: groups.flatMap(({ people }) => people),
    scores: scores.filter(({ teamId }) => teamId === null),
    merge: heightField ? mergeHeightScores : mergeJudges,
  });

  const place = getModalityVenue(modality, fields) as MarkPlace | null;
  const regular = calculation?.parts.filter(({ metadados }) => !metadados?.final) ?? [];
  const hasFinal = !!calculation && regular.length < calculation.parts.length;
  const getEntries = ({ people }: CallGroup) => people.map(({ id }) => marks.entries.find(entry => entry.id === id)!);
  const isLeft = (entry: MarkEntry) => heightField
    ? !isOut(entry.values)
    : getNextTurn({ entries: [entry], calculation: { ...calculation!, parts: regular }, byPerson: true, postponed: [], finalists: null }) !== null;
  const countLeft = (item: CallGroup) => getEntries(item).filter(isLeft).length;

  const name = getModalityLabel(modality);
  const isFinal = group === FINAL && hasFinal;
  const current = isFinal ? undefined : groups.find(({ number }) => String(number) === group);
  if (groups.length > 1 && !current && !isFinal && !editing) {
    const options = groups.map((item): GroupOption => ({
      value: String(item.number),
      label: `Grupo ${item.number}`,
      count: item.people.length,
      left: countLeft(item),
      isStarted: getEntries(item).some(({ values }) => Object.keys(values).length > 0),
    }));
    return (
      <LauncherShell title={name} description={`${countNoun(groups.length, GROUP_TEXT.turn)}, ${marks.entries.length} pessoas`} screen="grupos" onClose={onClose}>
        <GroupPicker
          title={isPaper ? 'Qual folha você vai passar?' : `Qual grupo vai ${!place || isJump(place) ? 'saltar' : 'lançar'} agora?`}
          groups={options}
          onPick={onGroup}
          onPickFinal={hasFinal && options.every(({ left }) => left === 0) ? () => onGroup(FINAL) : undefined}
        />
      </LauncherShell>
    );
  }

  const getNextStep = (): NextStep | undefined => {
    if (!current || groups.length === 1) return undefined;
    const title = `Grupo ${current.number} terminou`;
    const open = groups.filter(item => item !== current && countLeft(item) > 0);
    const following = open.find(({ number }) => number > current.number) ?? open[0];
    if (following) return { title, label: `${isPaper ? 'Passar' : 'Chamar'} o Grupo ${following.number}`, onGo: () => onGroup(String(following.number)) };
    return hasFinal ? { title: 'Todos os grupos terminaram', label: 'Ir para a final', onGo: () => onGroup(FINAL) } : undefined;
  };
  const isGroup = groups.length > 1 && !!current;
  const shared = {
    title: isGroup ? `Grupo ${current.number}, ${name}` : isFinal ? `Final, ${name}` : name,
    marks,
    entries: current ? getEntries(current) : marks.entries,
    next: getNextStep(),
    onClose,
  };
  // Outro grupo começa a tela do zero
  const key = group ?? '';

  if (heightField) {
    const { inicio, sobe } = heightField.metadados!.barra!;
    return (
      <HeightLauncher
        key={key}
        {...shared}
        place={(place as HeightVenue | null) ?? 'bar'}
        start={inicio}
        step={sobe}
        barKey={`barra:${judgeId}:${modality.id}:${key}`}
        isPaper={isPaper}
        editing={editing}
      />
    );
  }
  return (
    <AttemptLauncher
      key={key}
      {...shared}
      place={place}
      calculation={calculation!}
      isGroup={isGroup}
      finalKey={`finalistas:${judgeId}:${modality.id}`}
      byPerson={isPaper}
    />
  );
}
