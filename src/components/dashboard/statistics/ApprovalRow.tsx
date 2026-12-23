import { normalizeStatus } from '@/lib/athleteStatus';
import { countText } from '@/lib/text';
import type { AthleteManagement } from '@/types/api';
import { ActionRow } from '../charts/ActionRow';

interface ApprovalRowProps {
  people: AthleteManagement[];
  onOpen: () => void;
  className?: string;
}

export function ApprovalRow({ people, onOpen, className }: ApprovalRowProps) {
  const requests = people
    .map(({ modalidades }) => modalidades.filter(({ status }) => normalizeStatus(status) === 'pendente').length)
    .filter(count => count > 0);
  const total = requests.reduce((sum, count) => sum + count, 0);
  if (total === 0) return null;
  // Uma pessoa pode ter mais de um pedido, e a lista de Inscrições junta os pedidos por pessoa
  const owners = total > requests.length ? ` de ${countText(requests.length, 'pessoa', 'pessoas')}` : '';
  return (
    <ActionRow
      count={total}
      label={total === 1 ? 'inscrição espera a sua aprovação' : `inscrições${owners} esperam a sua aprovação`}
      onClick={onOpen}
      className={className}
    />
  );
}
