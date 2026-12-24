import { useRef, useState } from 'react';
import type { Entrant } from '@/hooks/useEntrants';
import { useQueuedScores, useScoreQueue } from '@/hooks/useScoreQueue';
import { DOUBLE_TAP_MS } from '@/hooks/useSingleTap';
import { applyQueued, type Score, type ScoreChanges } from '@/lib/api/scores';
import { isConfirmed } from '@/lib/scoring';
import type { CampoModelo } from '@/types/dynamicScoring';
import { latestByJudge } from './latestByJudge';

export interface MarkEntry {
  id: string;
  person: Entrant;
  /** Só o que este juiz lançou */
  own: Score['values'];
  /** Com o que os outros juízes lançaram */
  values: Score['values'];
  isChecked: boolean;
}

interface PersonChanges {
  athleteId: string;
  changes: ScoreChanges;
}

interface MarksOptions {
  judgeId: string;
  modalityId: number;
  modelId: number;
  fields: CampoModelo[];
  people: Entrant[];
  scores: Score[];
  merge: (others: Score[], own: Score['values']) => Score['values'];
}

/** As marcas de quem é chamado, já com o que espera na fila, e a gravação delas com "Desfazer" */
export function useMarks({ judgeId, modalityId, modelId, fields, people, scores, merge }: MarksOptions) {
  const queue = useScoreQueue();
  const [last, setLast] = useState<{ name: string; text: string; undo: PersonChanges[] } | null>(null);
  const savedAt = useRef(0);

  const shown = applyQueued(scores, judgeId, useQueuedScores(modalityId));
  const entries = people.map((person): MarkEntry => {
    const { mine, others } = latestByJudge(shown.filter(({ athleteId }) => athleteId === person.id), judgeId);
    const own = mine?.values ?? {};
    return { id: person.id, person, own, values: merge(others, own), isChecked: !!mine && isConfirmed(mine.values) };
  });
  const send = (list: PersonChanges[]) => queue.add(list.map(item => ({ modalityId, modelId, fields, teamId: null, ...item })));

  return {
    entries,
    last,
    /** Falso no segundo toque de um toque duplo, que não vale. No teclado do computador, rápido é só quem digita bem. */
    save: (name: string, text: string, list: PersonChanges[], isTyped = false): boolean => {
      if (!isTyped && Date.now() - savedAt.current < DOUBLE_TAP_MS) return false;
      savedAt.current = Date.now();
      send(list);
      setLast({
        name,
        text,
        undo: list.map(({ athleteId, changes }) => {
          const { own } = entries.find(({ id }) => id === athleteId)!;
          return { athleteId, changes: Object.fromEntries(Object.keys(changes).map(key => [key, own[key] ?? null])) };
        }),
      });
      return true;
    },
    undo: () => {
      if (last) send(last.undo);
      setLast(null);
    },
  };
}

export type Marks = ReturnType<typeof useMarks>;
