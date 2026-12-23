import { useCallback, useEffect, useRef, useState } from 'react';
import { type HeatDrafts, readDrafts, writeDraft } from '@/lib/heatDraft';
import { type HeatDraft, leave } from '@/lib/race';

/** As baterias no cronômetro deste juiz. Cada mudança aparece na tela e logo fica guardada no aparelho. */
export function useHeatDrafts(judgeId: string, eventId: string, modalityId: number) {
  const [drafts, setDrafts] = useState(() => readDrafts(judgeId, eventId, modalityId));
  const [isStored, setIsStored] = useState(true);
  const saved = useRef(drafts);

  useEffect(() => {
    const heats = Object.keys({ ...saved.current, ...drafts }).filter(heat => saved.current[heat] !== drafts[heat]);
    saved.current = drafts;
    if (heats.length > 0) setIsStored(heats.map(heat => writeDraft(judgeId, eventId, modalityId, heat, drafts[heat] ?? null)).every(Boolean));
  }, [drafts, judgeId, eventId, modalityId]);

  // Com a tela apagada o relógio contínuo pode parar: daí em diante vale a hora do celular
  useEffect(() => {
    const handleHide = () => {
      if (document.hidden) setDrafts(current => Object.fromEntries(Object.entries(current).map(([heat, draft]) => [heat, leave(draft)])));
    };
    document.addEventListener('visibilitychange', handleHide);
    return () => document.removeEventListener('visibilitychange', handleHide);
  }, []);

  /** Recebe a bateria como está agora, e não como a tela a desenhou: dois dedos chegam juntos. Nulo apaga. */
  const change = useCallback((heat: number, update: (draft: HeatDraft | undefined) => HeatDraft | null) => setDrafts((current): HeatDrafts => {
    const { [heat]: draft, ...others } = current;
    const next = update(draft);
    if (next === (draft ?? null)) return current;
    return next ? { ...others, [heat]: next } : others;
  }), []);

  return { drafts, change, isStored };
}
