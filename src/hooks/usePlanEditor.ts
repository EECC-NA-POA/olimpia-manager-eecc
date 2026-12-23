import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { getActionErrorDescription } from '@/lib/api/actionErrors';
import { PlanConflictError, saveHeatPlan } from '@/lib/api/heatPlan';
import { type HeatPlan, isSamePlan, toSavedPlan } from '@/lib/heats';
import { useSessionDraft } from './useSessionDraft';
import { useUnsavedNotice } from './useUnsavedNotice';

export type PlanStatus = 'idle' | 'saving' | 'saved' | 'failed';

/**
 * Montagem que se salva sozinha: cada mudança aparece na hora e vai para o banco em seguida,
 * uma de cada vez. Se o envio falhar, ela continua na tela até conseguir.
 */
export function usePlanEditor(modelId: number, saved: HeatPlan | null) {
  const queryClient = useQueryClient();
  /** A montagem que o banco não aceitou, e a que ele tinha nessa hora */
  const [draft, setDraft] = useSessionDraft<{ base: HeatPlan | null; plan: HeatPlan } | null>(`montagem-${modelId}`, null);
  /** O que ficou sem salvar da outra vez. Se alguém mudou a prova de lá para cá, vale o que está no banco. */
  const [left] = useState(draft && isSamePlan(draft.base, saved) ? draft.plan : null);
  const [plan, setPlan] = useState(left ?? saved);
  const [status, setStatus] = useState<PlanStatus>(left ? 'failed' : 'idle');
  /** As montagens antes de cada mudança, com o que mudou */
  const [past, setPast] = useState<{ plan: HeatPlan | null; text: string }[]>([]);
  /** O que o banco tem, até onde esta tela sabe */
  const base = useRef(saved);
  /** O que ainda falta gravar */
  const wanted = useRef(left);
  const isSaving = useRef(false);
  /** O motivo que a pessoa já leu: mudar mais alguém não repete o aviso */
  const lastReason = useRef<string | null>(null);
  useUnsavedNotice(() => status === 'failed', 'A montagem não foi salva');

  const accept = (current: HeatPlan | null) => {
    base.current = current;
    setPlan(current);
  };

  useEffect(() => {
    // Com mudança a caminho, quem confere se outra pessoa mudou é a gravação
    if (wanted.current) return;
    if (draft) setDraft(null);
    if (!isSamePlan(saved, base.current)) setPast([]);
    accept(saved);
  }, [saved]);

  const save = async () => {
    if (isSaving.current || !wanted.current) return;
    isSaving.current = true;
    setStatus('saving');
    try {
      while (wanted.current) {
        const next = wanted.current;
        if (!isSamePlan(next, base.current)) await saveHeatPlan({ modelId, before: base.current, next });
        base.current = toSavedPlan(next);
        // Durante o envio pode ter havido outra mudança: aí a volta seguinte grava
        if (wanted.current === next) wanted.current = null;
      }
      setDraft(null);
      lastReason.current = null;
      setStatus('saved');
    } catch (error) {
      console.error('Montagem não salva', error);
      const reason = getActionErrorDescription(error);
      if (reason !== lastReason.current) toast.error('A mudança não foi salva', { description: reason });
      lastReason.current = reason;
      if (error instanceof PlanConflictError) {
        setDraft(null);
        lastReason.current = null;
        wanted.current = null;
        setPast([]);
        setStatus('idle');
        accept(error.current);
      } else {
        setDraft({ base: base.current, plan: wanted.current! });
        setStatus('failed');
      }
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
    wanted.current = next;
    setPlan(next);
    save();
  };

  return {
    plan,
    status,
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
