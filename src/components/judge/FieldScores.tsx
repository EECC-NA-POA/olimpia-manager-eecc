import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { isJump, type MarkPlace } from '@/components/venue/MarksVenue';
import { goBackScreens } from '@/hooks/useBackButton';
import { getModalityLabel, isTeamModality } from '@/hooks/useEventModalities';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { applyChanges, type Score } from '@/lib/api/scores';
import { getNextTurn, mergeJudges } from '@/lib/attempts';
import { type CallGroup, getCallGroups } from '@/lib/callOrder';
import { readHeatPlan } from '@/lib/heats';
import { getHeightField, isOut, mergeHeights, readOldJump } from '@/lib/heights';
import { countNoun, GROUP_TEXT } from '@/lib/planText';
import { getCalculation, getFieldFormat } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { HeightVenue } from '@/lib/venues';
import { AthleteScores } from './AthleteScores';
import { AttemptLauncher } from './AttemptLauncher';
import { DefaultScores } from './DefaultScores';
import type { NextStep } from './Finished';
import { type GroupOption, GroupPicker } from './GroupPicker';
import { HeightLauncher } from './HeightLauncher';
import { LaunchButtons } from './LaunchButtons';
import type { LauncherProps } from './launchers';
import { LauncherShell } from './LauncherShell';
import { type MarkEntry, useMarks } from './useMarks';
import { bit, t } from '@/i18n/t';

/** Na URL, o voltar do celular fecha a tela de lançar */
const LAUNCH_PARAM = 'lancar';
const LIVE = 'ao-vivo';
const PAPER = 'papel';
/** Também na URL: recarregar continua no mesmo grupo */
const GROUP_PARAM = 'grupo';
const FINAL = 'final';

const mergeHeightScores = (others: Score[], own: Score['values']) => mergeHeights([...others.map(({ values }) => values), own]);

/** Saltos e lançamentos: a lista de quem compete e a chamada, na ordem que a organização montou */
export function FieldScores(props: LauncherProps) {
  const { eventId, judgeId, modality, canEdit, context: { fields }, entrants } = props;
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  /** Na altura, corrigir abre a folha da pessoa no lugar da ficha */
  const editor = useUrlPanel('corrigir');
  const editingId = entrants.find(({ id }) => id === editor.value)?.id;
  const isHeight = !!getHeightField(fields);
  const calculation = getCalculation(fields);
  const isMeasured = calculation?.type === 'maior' && getFieldFormat(calculation.result) === 'distancia';
  // Regra mexida campo por campo pode ter ficado sem as tentativas
  if (isTeamModality(modality) || (!isHeight && !isMeasured)) return <DefaultScores {...props} />;

  const { [LAUNCH_PARAM]: mode, [GROUP_PARAM]: group, ...rest } = Object.fromEntries(params);
  const open = (value: string) => setParams({ ...rest, [LAUNCH_PARAM]: value }, { state: { launched: true } });
  const close = () => {
    if (state?.launched) goBackScreens();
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
        onEdit={isHeight ? editor.open : undefined}
      >
        {canEdit && <LaunchButtons onLive={() => open(LIVE)} onPaper={() => open(PAPER)} />}
      </AthleteScores>
      {canEdit && (editingId || mode === LIVE || mode === PAPER) && (
        <FieldLauncher
          key={editingId ?? mode}
          {...props}
          isPaper={mode === PAPER}
          editing={editingId}
          group={group}
          onGroup={value => setParams({ ...rest, [LAUNCH_PARAM]: mode, [GROUP_PARAM]: value }, { replace: true, state })}
          onClose={editingId ? editor.close : close}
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
  // A ordem de quando a tela abriu: se mudasse no meio, o juiz chamaria alguém duas vezes.
  // Quem é confirmado depois entra no fim do grupo dele ou, se o grupo é novo, do último.
  const live = getCallGroups(entrants, readHeatPlan(modelFields));
  const [opened] = useState(live);
  const known = new Set(opened.flatMap(({ people }) => people.map(({ id }) => id)));
  const groups = opened.map((item, index) => ({
    ...item,
    people: [...item.people, ...live
      .filter(({ number }) => number === item.number || (index === opened.length - 1 && !opened.some(other => other.number === number)))
      .flatMap(({ people }) => people.filter(({ id }) => !known.has(id)))],
  }));
  const heightField = getHeightField(fields);
  const calculation = getCalculation(fields);
  const marks = useMarks({
    judgeId, modelId, fields, modalityId: modality.id,
    people: groups.flatMap(({ people }) => people),
    scores: scores.filter(({ teamId }) => teamId === null).map(score => heightField
      ? { ...score, values: applyChanges(score.values, readOldJump(score.values, heightField.chave_campo)) }
      : score),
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
      label: t`Grupo ${item.number}`,
      count: item.people.length,
      left: countLeft(item),
      isStarted: getEntries(item).some(({ values }) => Object.keys(values).length > 0),
    }));
    return (
      <LauncherShell title={name} description={t`${countNoun(groups.length, GROUP_TEXT.turn)}, ${marks.entries.length} pessoas`} screen="grupos" onClose={onClose}>
        <GroupPicker
          title={isPaper ? t('Qual folha você vai passar?') : t`Qual grupo vai ${!place ? bit`` : isJump(place) ? bit`saltar ` : bit`lançar `}agora?`}
          groups={options}
          onPick={onGroup}
          onPickFinal={hasFinal && options.every(({ left }) => left === 0) ? () => onGroup(FINAL) : undefined}
        />
      </LauncherShell>
    );
  }

  const getNextStep = (): NextStep | undefined => {
    if (!current || groups.length === 1) return undefined;
    const title = t`Grupo ${current.number} terminou`;
    const open = groups.filter(item => item !== current && countLeft(item) > 0);
    const following = open.find(({ number }) => number > current.number) ?? open[0];
    if (following) return { title, label: t`${isPaper ? bit`Passar` : bit`Chamar`} o Grupo ${following.number}`, onGo: () => onGroup(String(following.number)) };
    return hasFinal ? { title: t('Todos os grupos terminaram'), label: t('Ir para a final'), onGo: () => onGroup(FINAL) } : undefined;
  };
  const isGroup = groups.length > 1 && !!current;
  const shared = {
    title: isGroup ? t`Grupo ${current.number}, ${name}` : isFinal ? t`Final, ${name}` : name,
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
      // Sem saber o lugar, o mesmo campo que quem montou viu
      place={place ?? 'sector'}
      calculation={calculation!}
      isGroup={isGroup}
      finalKey={`finalistas:${judgeId}:${modality.id}`}
      draftKey={`medida:${judgeId}:${modality.id}:${key}`}
      byPerson={isPaper}
    />
  );
}
