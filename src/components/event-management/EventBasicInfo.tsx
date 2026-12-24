import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { eventSchema } from '@/components/events/EventFormSchema';
import { type EventQuestionId, getEventQuestion } from '@/components/events/eventQuestions';
import { fromEventRow } from '@/components/events/eventRow';
import { SECTION_PARAM } from '@/components/navigation/tasks';
import { RowBox } from '@/components/ui/row-box';
import { AnswerRow } from '@/components/ui/row-list';
import { useBranchData } from '@/hooks/dashboard/useBranchData';
import { supabase } from '@/lib/supabase';
import type { Event } from '@/lib/types/database';
import { EventAnswerDialog } from './EventAnswerDialog';
import { EventPublicPage } from './EventPublicPage';
import { t } from '@/i18n/t';

const GROUPS: { title: string; questions: EventQuestionId[] }[] = [
  { title: t('Divulgação'), questions: ['publishing', 'status', 'photo'] },
  { title: t('O evento'), questions: ['name', 'type', 'about', 'features'] },
  { title: t('Datas'), questions: ['days', 'enrollment'] },
  { title: t('Lugar e organização'), questions: ['city', 'place', 'host'] },
];

const QUESTION_IDS = GROUPS.flatMap(({ questions }) => questions);

const fetchHasBranches = async (eventId: string) => {
  const { data, error } = await supabase.from('eventos_filiais').select('filial_id').eq('evento_id', eventId).limit(1);
  if (error) throw error;
  return data.length > 0;
};

/** As respostas do evento. Tocar numa linha abre só a pergunta dela. */
export function EventBasicInfo({ eventData }: { eventData: Event }) {
  const [, setParams] = useSearchParams();
  const { branches = [] } = useBranchData();
  const [editing, setEditing] = useState<EventQuestionId | null>(null);
  const { data: hasBranches } = useQuery({
    queryKey: ['event-has-branches', eventData.id],
    queryFn: () => fetchHasBranches(eventData.id),
    refetchOnMount: 'always',
  });

  const values = fromEventRow(eventData);
  const issues = eventSchema.safeParse(values).error?.issues ?? [];
  const missing: { label: string; onOpen: () => void }[] = [
    ...(hasBranches === false
      ? [{ label: t('Marcar as sedes: sem isso ninguém se inscreve'), onOpen: () => setParams({ [SECTION_PARAM]: 'branches' }) }] : []),
    ...QUESTION_IDS
      // A foto e o dia mostram um texto mesmo sem resposta
      .filter(id => !(id === 'photo' ? values.foto_evento : id === 'days' ? values.data_inicio_evento : getEventQuestion(id).describe(values)))
      .map(id => ({ label: getEventQuestion(id).label, onOpen: () => setEditing(id) })),
  ];

  return (
    <div className="space-y-6">
      <EventPublicPage event={eventData} onEdit={setEditing} />

      {missing.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t`Falta preencher (${missing.length})`}</h2>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            {missing.map(({ label, onOpen }) => (
              <button
                key={label}
                type="button"
                onClick={onOpen}
                className="flex min-h-[52px] items-center justify-between gap-3 rounded-lg border-l-4 border-olimpics-orange-primary bg-card px-4 py-2 text-left text-base font-medium shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label}
                <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid items-start gap-x-6 gap-y-5 lg:grid-cols-2">
        {GROUPS.map(({ title, questions }) => (
          <section key={title} className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>
            <RowBox>
              {questions.map(id => {
                const { label, describe, fields } = getEventQuestion(id);
                const answer = describe(values);
                const problem = issues.find(({ path }) => (fields as string[]).includes(path.join('.')));
                return (
                  <AnswerRow
                    key={id}
                    label={label}
                    value={answer && (
                      <>
                        <span className="line-clamp-3">{answer}</span>
                        {problem && <span className="block text-sm font-medium text-destructive">{problem.message}</span>}
                      </>
                    )}
                    onEdit={() => setEditing(id)}
                  />
                );
              })}
            </RowBox>
          </section>
        ))}
      </div>

      {editing && (
        <EventAnswerDialog event={eventData} questionId={editing} branches={branches} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
