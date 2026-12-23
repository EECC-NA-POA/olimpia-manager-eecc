import { normalizeStatus } from '@/lib/athleteStatus';
import type { AthleteManagement } from '@/types/api';
import { ActionRow } from '../charts/ActionRow';

interface ApprovalRowProps {
  people: AthleteManagement[];
  onOpen: () => void;
  className?: string;
}

export function ApprovalRow({ people, onOpen, className }: ApprovalRowProps) {
  const count = people.flatMap(({ modalidades }) => modalidades).filter(({ status }) => normalizeStatus(status) === 'pendente').length;
  if (count === 0) return null;
  return (
    <ActionRow
      count={count}
      label={count === 1 ? 'inscrição espera a sua aprovação' : 'inscrições esperam a sua aprovação'}
      onClick={onOpen}
      className={className}
    />
  );
}
