import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export const StatusBadge = ({ label, className }: { label: string; className: string }) => (
  <Badge variant="outline" className={cn('shrink-0 whitespace-nowrap border-transparent', className)}>{label}</Badge>
);
