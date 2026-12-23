import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { EventAction, EventActionKind } from '@/lib/publicEventAction';
import { cn } from '@/lib/utils';

interface EventActionButtonProps {
  action: EventAction;
  /** Na barra fixa, sobre o branco: verde e menor */
  isInBar?: boolean;
  handlers: Record<Exclude<EventActionKind, 'my-events' | 'all-events'>, () => void>;
}

/** O botão principal da página do evento */
export function EventActionButton({ action: { action, label }, isInBar, handlers }: EventActionButtonProps) {
  if (!action) return null;
  const size = isInBar ? 'h-12 shrink-0 px-5 text-base font-semibold' : 'h-14 w-full px-8 text-lg font-semibold md:w-auto';
  if (action === 'my-events' || action === 'all-events') {
    return (
      <Button asChild size="lg" variant="outline" className={cn(size, isInBar ? 'border-primary text-primary' : 'border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white')}>
        <Link to={action === 'my-events' ? '/event-selection' : '/events'}>{label}</Link>
      </Button>
    );
  }
  return (
    <Button size="lg" className={cn(size, !isInBar && 'bg-olimpics-orange-primary text-foreground hover:bg-olimpics-orange-primary/90')} onClick={handlers[action]}>
      {label}
    </Button>
  );
}
