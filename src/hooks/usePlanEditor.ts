import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { PlanConflictError, saveHeatPlan } from '@/lib/api/heatPlan';
import { type HeatPlan, isSamePlan, toSavedPlan } from '@/lib/heats';
import { getPlanDraftKey, type PlanDraft, readPlanDraft, writePlanDraft } from '@/lib/planDraft';
import { type GetSpot, listChanged, mergePlans } from '@/lib/planMerge';
import { useUnsavedNotice } from './useUnsavedNotice';
import { t } from '@/i18n/t';

export type PlanStatus = 'idle' | 'saving' | 'saved' | 'failed';
type Side = 'mine' | 'theirs';

interface PlanEditorOptions {
  eventId: string;
  modelId: number;
  saved: HeatPlan | null;
  /** O que conta como o mesmo lugar, quando não é cada raia */
  getSpot?: GetSpot;
  /** Evento fechado: só dá para ver o que está no banco */
  canEdit: boolean;
}

/**
 * Montagem que se salva sozinha: cada mudança aparece na hora, fica guardada no aparelho e vai para o banco
 * em seguida, uma de cada vez. Se o envio falhar, ela continua na tela até conseguir. Se outra pessoa mudou
 * a mesma prova, as duas mudanças se juntam ou, quando não dá, a pessoa escolhe: nada some calado.
 */
export function usePlanEditor({ eventId, modelId, saved, getSpot, canEdit }: PlanEditorOptions) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [key] = useState(() => getPlanDraftKey(user?.id ?? '', eventId, modelId));
  const [left] = useState(() => canEdit ? readPlanDraft(key) : null);
  /** O que ainda falta gravar, igual ao que está no aparelho */
  const draft = useRef(left);
  /** O que o banco tem, até onde esta tela sabe */
  const base = useRef(left ? left.base : saved);
  const [plan, setPlan] = useState(left?.plan ?? saved);
  const [status, setStatus] = useState<PlanStatus>('idle');
  /** As montagens antes de cada mudança, com o que mudou */
  const [past, setPast] = useState<{ plan: HeatPlan | null; text: string }[]>([]);
  /** As duas que não se juntam, e a que está na tela */
  const [conflict, setConflict] = useState<{ mine: HeatPlan; theirs: HeatPlan | null; shown: Side } | null>(null);
  const isSaving = useRef(false);
  /** O motivo que a pessoa já leu: mudar mais alguém não repete o aviso */
  const lastReason = useRef<string | null>(null);
  useUnsavedNotice(() => status === 'failed', t('A montagem não foi salva'), t('O que você fez continua guardado neste aparelho.'));

  const keep = (next: Omit<PlanDraft, 'base'> | null) => {
    draft.current = next && { ...next, base: base.current };
    writePlanDraft(key, draft.current);
  };

  /** Há mudança por gravar e o banco tem outra coisa: junta as duas ou, se não der, pergunta. Diz se juntou. */
  const join = (current: HeatPlan | null) => {
    const { plan: mine, sent } = draft.current!;
    if (sent && isSamePlan(sent, current)) base.current = current;
    const isChanged = !isSamePlan(current, base.current);
    const joined = mergePlans(base.current, mine, current, getSpot);
    if (isChanged) setPast([]);
    if (joined === undefined) {
      setConflict(before => ({ mine, theirs: current, shown: before?.shown ?? 'theirs' }));
      return false;
    }
    setConflict(null);
    base.current = current;
    keep(joined && !isSamePlan(joined, current) ? { plan: joined } : null);
    setPlan(joined);
    if (isChanged && draft.current) toast.warning(t('Outra pessoa também mudou esta prova'), { description: t('As duas mudanças estão juntas nesta tela.') });
    return true;
  };

  const isFirst = useRef(true);
  // Antes de pintar: a montagem velha não pisca na tela
  useLayoutEffect(() => {
    if (draft.current) {
      // Com mudança a caminho, quem confere se outra pessoa mudou é a gravação
      if (isSaving.current || !(isFirst.current || conflict || isSamePlan(draft.current.plan, saved))) return;
      join(saved);
      setStatus(draft.current ? 'failed' : 'idle');
      // Sem isto, quem não quer mais a mudança de antes não teria como largar dela
      if (isFirst.current && draft.current) setPast([{ plan: saved, text: t('Esta mudança tinha ficado sem salvar.') }]);
    } else {
      if (!isSamePlan(saved, base.current)) setPast([]);
      base.current = saved;
      setPlan(saved);
    }
    isFirst.current = false;
  }, [saved]);

  const save = async () => {
    if (isSaving.current || !draft.current) return;
    isSaving.current = true;
    setStatus('saving');
    try {
      while (draft.current) {
        const next = draft.current.plan;
        try {
          if (!isSamePlan(next, base.current)) {
            await saveHeatPlan({ modelId, before: base.current, next, onSend: () => keep({ ...draft.current!, sent: next }) });
          }
        } catch (error) {
          if (!(error instanceof PlanConflictError) || !join(error.current)) throw error;
          continue;
        }
        base.current = toSavedPlan(next);
        // Durante o envio pode ter havido outra mudança: aí a volta seguinte grava
        keep(draft.current.plan === next ? null : { plan: draft.current.plan });
      }
      lastReason.current = null;
      setStatus('saved');
    } catch (error) {
      setStatus('failed');
      console.error('Montagem não salva', error);
      const reason = getActionErrorDescription(error);
      if (reason !== lastReason.current) toast.error(t('A mudança não foi salva'), { description: reason });
      lastReason.current = reason;
    } finally {
      isSaving.current = false;
    }
    ['plans', 'scoring-model', 'scoring-models', 'my-places'].forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
  };

  useEffect(() => {
    if (status !== 'saving' && status !== 'failed') return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    window.addEventListener('online', save);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('online', save);
    };
  }, [status]);

  const set = (next: HeatPlan) => {
    // Outra pessoa ou outro botão aparece debaixo do dedo
    ignoreSecondTap();
    keep({ ...draft.current, plan: next });
    setPlan(next);
    save();
  };

  return {
    /** Na dúvida entre duas, a que a pessoa está olhando */
    plan: conflict ? conflict[conflict.shown] : plan,
    status,
    conflict: conflict && {
      shown: conflict.shown,
      show: (shown: Side) => setConflict({ ...conflict, shown }),
      changed: listChanged(conflict.mine, conflict.theirs),
      choose: (side: Side) => {
        const { mine, theirs } = conflict;
        // O que os atletas já veem continua à vista
        const chosen = side === 'mine' ? { ...mine, isDraft: mine.isDraft && theirs?.isDraft !== false } : theirs;
        base.current = theirs;
        lastReason.current = null;
        setConflict(null);
        // Quem escolheu errado ainda desfaz
        setPast([{ plan: side === 'mine' ? theirs : mine, text: side === 'mine' ? t('Ficou a sua montagem.') : t('Ficou a montagem que estava no sistema.') }]);
        if (chosen && side === 'mine') return set(chosen);
        ignoreSecondTap();
        keep(null);
        setPlan(theirs);
        setStatus('idle');
      },
    },
    /** O que mudou por último: "Ana e Bia trocaram de lugar." */
    lastText: past.at(-1)?.text,
    /** A montagem para onde o desfazer volta */
    previous: past.at(-1)?.plan,
    change: (next: HeatPlan, text: string) => {
      setPast([...past, { plan, text }]);
      set(next);
    },
    undo: () => {
      const last = past.at(-1);
      if (!last || !plan) return;
      setPast(past.slice(0, -1));
      // Desfazer mexe nos lugares. O que os atletas já veem continua à vista.
      set({ ...(last.plan ?? { ...plan, places: [] }), isDraft: plan.isDraft });
    },
    show: () => { if (plan) set({ ...plan, isDraft: false }); },
    retry: () => {
      lastReason.current = null;
      save();
    },
  };
}

export type PlanEditor = ReturnType<typeof usePlanEditor>;
