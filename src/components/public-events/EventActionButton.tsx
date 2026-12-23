import { MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { EventAction, EventActionKind } from '@/lib/publicEventAction';
import { cn } from '@/lib/utils';

interface EventActionButtonProps {
  action: EventAction;
  /** Na barra fixa, sobre o branco: verde e menor */
  isInBar?: boolean;
  /** Abre o WhatsApp com a mensagem do evento */
  shareUrl: string;
  handlers: Record<Exclude<EventActionKind, 'share' | 'own-events' | 'all-events'>, () => void>;
}

/** O botão principal da página do evento */
export function EventActionButton({ action: { action, label }, isInBar, shareUrl, handlers }: EventActionButtonProps) {
  if (!action) return null;
  const size = cn('h-auto whitespace-normal py-2 text-center font-semibold', isInBar ? 'min-h-12 grow px-5 text-base' : 'min-h-14 w-full px-8 text-lg md:w-auto');
  if (action === 'own-events' || action === 'all-events') {
    return (
      <Button asChild size="lg" variant="outline" className={cn(size, isInBar ? 'border-primary text-primary' : 'border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white')}>
        <Link to="/events">{label}</Link>
      </Button>
    );
  }
  const color = !isInBar && 'bg-olimpics-orange-primary text-foreground hover:bg-olimpics-orange-primary/90';
  if (action === 'share') {
    return (
      <Button asChild size="lg" className={cn(size, color)}>
        <a href={shareUrl} target="_blank" rel="noopener noreferrer"><MessageCircle />{label}</a>
      </Button>
    );
  }
  return <Button size="lg" className={cn(size, color)} onClick={handlers[action]}>{label}</Button>;
}
