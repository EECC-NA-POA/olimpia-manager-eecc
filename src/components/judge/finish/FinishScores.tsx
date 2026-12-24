import { useState } from 'react';
import { ClipboardPen, Flag, Timer } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { StartGroupNote } from '@/components/plan/StartGroupNote';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { getTeamColors } from '@/components/venue/Piece';
import { SmallCrowd, StartScene } from '@/components/venue/StartBoard';
import { goBackScreens } from '@/hooks/useBackButton';
import { isTeamModality } from '@/hooks/useEventModalities';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { sortByNumber } from '@/lib/finish';
import { FINISH_MODES, type FinishMode, isOpenFinish, readFinish, writeFinish } from '@/lib/finishDraft';
import { getRaceScores, getRunners, isFinal, readHeatPlan } from '@/lib/heats';
import { countEntrants } from '@/lib/planText';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { RaceVenue } from '@/lib/venues';
import { DefaultScores } from '../DefaultScores';
import type { LauncherProps } from '../launchers';
import { FinishLauncher } from './FinishLauncher';
import { bit, t } from '@/i18n/t';

const CROWD_LIMIT = 27;
const isPaper = (mode: FinishMode) => mode === 'papel' || mode === 'final-papel';

/** A corrida sem raias para o juiz: marcar a chegada ou passar a folha e, embaixo, a lista para corrigir e conferir */
export function FinishScores(props: LauncherProps) {
  const { eventId, judgeId, modality, canEdit, context, entrants } = props;
  const { value, open, close } = useUrlPanel('lancar');
  const [, setParams] = useSearchParams();
  const [discarded, setDiscarded] = useState<FinishMode | null>(null);
  const mode = FINISH_MODES.find(other => other === value);

  if (mode && canEdit) {
    /** A lista desta prova, ou a da que largou junto, no lugar dela no histórico */
    const showRace = (raceId: number) => {
      if (raceId === modality.id) return close();
      const show = () => setParams({ modalidade: String(raceId) }, { replace: true, state: window.history.state?.usr });
      if (window.history.state?.usr?.fromList) goBackScreens(1, show);
      else show();
    };
    return (
      <FinishLauncher
        key={mode}
        {...props}
        mode={mode}
        onConfirm={showRace}
        onClose={close}
      />
    );
  }

  const { modelFields: fields, scores } = context;
  const runners = getRunners(readHeatPlan(fields), getRaceScores(scores, entrants), entrants.map(({ id }) => id));
  const getColor = getTeamColors(entrants.map(({ branchName }) => branchName));
  const drafts = FINISH_MODES.flatMap(other => {
    const saved = readFinish(judgeId, other, modality.id);
    return saved && isOpenFinish(saved.draft) ? [{ mode: other, ...saved }] : [];
  });
  const renderPhase = (live: FinishMode, paper: FinishMode, label: string, ids: string[]) => {
    const isComplete = ids.every(id => runners.some(runner => runner.id === id && isFinal(runner) === (live === 'final') && runner.score));
    const draft = drafts.find(other => other.mode === live || other.mode === paper);
    if (draft) {
      const count = draft.draft.arrivals.length;
      return (
        <div className="space-y-3 rounded-xl bg-amber-50 p-3 text-amber-950 ring-2 ring-olimpics-orange-primary">
          <p className="flex items-center gap-2 font-display text-2xl font-bold leading-none">
            {isPaper(draft.mode) ? <ClipboardPen aria-hidden className="h-6 w-6 shrink-0" /> : <Timer aria-hidden className="h-6 w-6 shrink-0" />}
            {isPaper(draft.mode) ? t('A folha ficou pela metade') : t('O relógio está correndo')}
          </p>
          <p>{isPaper(draft.mode) ? t`Você passou ${count === 1 ? bit`1 linha` : bit`${count} linhas`}.` : count === 0 ? t('Ninguém chegou ainda.') : t`Você marcou ${count === 1 ? bit`1 chegada` : bit`${count} chegadas`}.`}</p>
          <Button className="h-16 w-full text-lg font-bold" onClick={() => open(draft.mode)}>{isPaper(draft.mode) ? t('Continuar a folha') : t('Voltar para a chegada')}</Button>
          <Button variant="ghost" className="h-12 w-full underline" onClick={() => setDiscarded(draft.mode)}>{t('Descartar e começar de novo')}</Button>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <Button variant={isComplete ? 'outline' : 'default'} className="h-16 w-full text-xl font-bold" onClick={() => open(live)}>
          <Flag aria-hidden className="mr-2 h-6 w-6" />
          {label}
        </Button>
        <Button variant="outline" className="h-14 w-full text-lg" onClick={() => open(paper)}>
          <ClipboardPen aria-hidden className="mr-2 h-5 w-5" />
          {live === 'final' ? t('Passar a final do papel') : t('Passar do papel')}
        </Button>
      </div>
    );
  };
  const finalists = runners.filter(isFinal).map(({ id }) => id);

  return (
    <div className="space-y-4">
      <section aria-label={t('Chegada')} className="rounded-2xl border bg-card p-3 sm:p-4 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="space-y-3">
          <h3 className="font-display text-3xl font-bold leading-none">{countEntrants(entrants.length, isTeamModality(modality))}</h3>
          {canEdit && renderPhase('ao-vivo', 'papel', t('Marcar a chegada'), entrants.map(({ id }) => id))}
          {canEdit && finalists.length > 0 && renderPhase('final', 'final-papel', t`Marcar a final (${finalists.length})`, finalists)}
        </div>
        <div className="mt-4 space-y-3 lg:mt-0">
          <StartScene venue={getModalityVenue(modality, fields) as RaceVenue | null}>
            <SmallCrowd limit={CROWD_LIMIT} people={sortByNumber(entrants).map(({ name, number, branchName, isWoman }) => ({ name, number, isWoman, color: getColor(branchName) }))} />
          </StartScene>
          <StartGroupNote eventId={eventId} modalityId={modality.id} />
        </div>
      </section>
      <DefaultScores {...props} />
      {discarded && (
        <ConfirmDialog
          title={isPaper(discarded) ? t('Descartar esta folha?') : t('Descartar esta chegada?')}
          description={t`${isPaper(discarded) ? bit`As linhas passadas somem` : bit`O relógio e as chegadas sem número somem`} deste celular. Os tempos que já têm dono continuam na lista.`}
          confirmLabel={t('Descartar')}
          destructive
          onConfirm={() => { writeFinish(drafts.find(other => other.mode === discarded)!.key, null); setDiscarded(null); }}
          onClose={() => setDiscarded(null)}
        />
      )}
    </div>
  );
}
