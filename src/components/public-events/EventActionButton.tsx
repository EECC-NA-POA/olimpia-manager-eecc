import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { EventAction } from '@/lib/publicEventAction';
import { getEventUrl, getShareMessage } from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { getWhatsAppShareUrl } from '@/lib/whatsapp';

interface EventActionButtonProps {
  event: Event;
  action: EventAction;
  onOpen: () => void;
  onEnroll: () => void;
  onSignIn: () => void;
  onChooseBranch: () => void;
}

const BUTTON_CLASS = 'h-14 w-full text-lg font-semibold';

/** O botão principal da página do evento */
export function EventActionButton({ event, action: { action, label }, onOpen, onEnroll, onSignIn, onChooseBranch }: EventActionButtonProps) {
  switch (action) {
    case undefined: return null;
    case 'share':
      return (
        <Button asChild size="lg" className={BUTTON_CLASS}>
          <a href={getWhatsAppShareUrl(getShareMessage(event, getEventUrl(event)))} target="_blank" rel="noopener noreferrer">{label}</a>
        </Button>
      );
    case 'my-events':
    case 'all-events':
      return (
        <Button asChild size="lg" variant="outline" className={`${BUTTON_CLASS} border-primary text-primary`}>
          <Link to={action === 'my-events' ? '/event-selection' : '/events'}>{label}</Link>
        </Button>
      );
  }
  const onClick = { open: onOpen, enroll: onEnroll, 'sign-in': onSignIn, 'choose-branch': onChooseBranch }[action];
  return <Button size="lg" className={BUTTON_CLASS} onClick={onClick}>{label}</Button>;
}
