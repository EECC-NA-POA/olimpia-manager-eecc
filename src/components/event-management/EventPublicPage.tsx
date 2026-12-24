import { ArrowRight } from 'lucide-react';
import { EventShareButtons } from '@/components/events/EventShareButtons';
import type { EventQuestionId } from '@/components/events/eventQuestions';
import { Button } from '@/components/ui/button';
import { formatDateOnly } from '@/lib/dates';
import { getEnrollmentStatus } from '@/lib/eventEnrollment';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { bit, rich, t } from '@/i18n/t';

function describeLink(event: Event): string {
  if (event.status_evento === 'em_teste') return t('O evento está em teste: a página diz que ainda está em preparação.');
  switch (getEnrollmentStatus(event)) {
    case 'open': return t('Mande este link para os atletas se inscreverem.');
    case 'upcoming': return t`As inscrições abrem em ${formatDateOnly(event.data_inicio_inscricao)}. O link já pode ser divulgado.`;
    case 'closed': return t`As inscrições terminaram em ${formatDateOnly(event.data_fim_inscricao)}. O link continua abrindo.`;
    case 'suspended': return t('As inscrições estão suspensas. O link continua abrindo.');
    case 'event_closed': return t('O evento já acabou. O link continua abrindo.');
  }
}

/** O link da página de divulgação */
export function EventPublicPage({ event, onEdit }: { event: Event; onEdit: (questionId: EventQuestionId) => void }) {
  const isHidden = event.status_evento === 'encerrado_oculto';
  const isOn = !!event.visibilidade_publica && !isHidden;

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 lg:flex lg:items-center lg:justify-between lg:gap-6 lg:space-y-0">
      <div className="min-w-0 space-y-1">
        <h2 className="flex items-center gap-3 text-lg font-semibold">
          {rich`Página do evento${<span className={cn('rounded-full px-3 py-0.5 text-sm font-semibold', isOn ? 'bg-primary/10 text-primary' : 'bg-olimpics-orange-primary/20 text-foreground')}>{bit`${isOn ? bit`Ligada` : bit`Desligada`}`}</span>}`}
        </h2>
        <p className="text-base">
          {isOn ? describeLink(event) : isHidden
            ? t('A situação "Encerrado e escondido" tira a página do ar. Só a organização vê o evento.')
            : t('A página está desligada. Só a organização vê o evento.')}
        </p>
      </div>
      {isOn ? (
        <EventShareButtons event={event} isMain className="lg:w-80 lg:shrink-0" />
      ) : (
        <Button className="w-full lg:w-auto" onClick={() => onEdit(isHidden ? 'status' : 'publishing')}>
          {isHidden ? t('Mudar a situação') : t('Ligar a página')}
          <ArrowRight />
        </Button>
      )}
    </section>
  );
}
