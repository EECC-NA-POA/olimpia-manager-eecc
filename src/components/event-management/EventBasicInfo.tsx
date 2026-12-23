import { useState } from 'react';
import { AnswerReview } from '@/components/auth/AnswerReview';
import { eventSchema } from '@/components/events/EventFormSchema';
import { type EventQuestionId, getEventQuestion } from '@/components/events/eventQuestions';
import { fromEventRow } from '@/components/events/eventRow';
import { useBranchData } from '@/hooks/dashboard/useBranchData';
import type { Event } from '@/lib/types/database';
import { EventAnswerDialog } from './EventAnswerDialog';
import { EventPublicPage } from './EventPublicPage';

const QUESTIONS: EventQuestionId[] = [
  'publishing', 'status', 'name', 'type', 'about', 'days', 'enrollment', 'city', 'place', 'host', 'photo', 'features',
];

/** As respostas do evento, cada uma com um "Mudar" que abre só aquela pergunta */
export function EventBasicInfo({ eventData }: { eventData: Event }) {
  const { branches = [] } = useBranchData();
  const [editing, setEditing] = useState<EventQuestionId | null>(null);

  const values = fromEventRow(eventData);
  const issues = eventSchema.safeParse(values).error?.issues ?? [];

  return (
    <div className="space-y-6">
      <EventPublicPage event={eventData} />
      <AnswerReview
        actionLabel="Mudar"
        onCorrect={index => setEditing(QUESTIONS[index])}
        items={QUESTIONS.map((id, index) => {
          const { label, describe, fields } = getEventQuestion(id);
          const problem = issues.find(({ path }) => (fields as string[]).includes(path.join('.')));
          return {
            label,
            step: index,
            value: (
              <>
                {describe(values) || 'Não informado'}
                {problem && <span className="mt-0.5 block text-sm font-medium text-red-700">{problem.message}</span>}
              </>
            ),
          };
        })}
      />
      {editing && (
        <EventAnswerDialog event={eventData} questionId={editing} branches={branches} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
