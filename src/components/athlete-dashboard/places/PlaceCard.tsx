import type { ReactNode } from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { getModalityLabel } from '@/hooks/useEventModalities';
import type { MyPlace } from '@/lib/api/myPlaces';
import { cn } from '@/lib/utils';
import type { ModalityScheduleItem } from '../hooks/useModalitySchedules';
import { describeMyPlace, describeSeenAt, describeWhen } from './placeText';
import { bit, t } from '@/i18n/t';

export interface PlaceCardProps {
  item: MyPlace;
  /** A atividade desta modalidade no cronograma, quando já tem dia */
  activity?: ModalityScheduleItem;
  /** De quando é a leitura, quando não deu para ler agora */
  seenAt?: number;
}

interface PlaceFrameProps extends PlaceCardProps {
  /** Onde a pessoa vai, em letra grande */
  phrase: string;
  /** O desenho do lugar */
  children?: ReactNode;
  /** No lugar do aviso de que pode mudar */
  note?: string;
}

/** O que o cartão de toda modalidade tem igual: de quem é, qual é a prova, quando, e o aviso */
export function PlaceFrame({ item, activity, seenAt, phrase, children, note }: PlaceFrameProps) {
  const { childName, modality, team, fields, kind } = item;
  const when = describeWhen(item, activity);
  return (
    <article className="space-y-3 rounded-2xl bg-card p-4 shadow-[0_0_0_1.5px_#CFD6D2,0_5px_0_1px_#C3CCC7]">
      <div className="flex items-center gap-3">
        <ModalityMini modality={modality} fields={fields} />
        <div className="min-w-0 break-words leading-snug">
          {childName && <p className="text-lg font-bold leading-snug">{childName}</p>}
          <h3 className={childName ? undefined : 'text-lg font-semibold leading-snug'}>{getModalityLabel(modality)}</h3>
          {team && <p className="text-sm text-muted-foreground">{/^equipe\b/i.test(team.name) ? team.name : t`Equipe ${team.name}`}</p>}
        </div>
      </div>
      <p className="font-display text-[32px] font-bold leading-9 text-olimpics-green-deep">{phrase}</p>
      {children && <div className="pb-1.5">{children}</div>}
      <div className="space-y-1">
        {when && <p className="flex gap-2"><CalendarDays aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{when}</p>}
        {activity?.local && <p className="flex gap-2"><MapPin aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{activity.local}</p>}
        <p className={cn('pt-1 text-sm', seenAt ? 'font-semibold' : 'text-muted-foreground')}>{seenAt ? describeSeenAt(seenAt) : note ?? t`Pode mudar até ${kind === 'race' ? bit`a largada` : bit`a hora da prova`}. Escute a chamada.`}</p>
      </div>
    </article>
  );
}

export const PlaceCard = (props: PlaceCardProps) => <PlaceFrame {...props} phrase={describeMyPlace(props.item)} />;
