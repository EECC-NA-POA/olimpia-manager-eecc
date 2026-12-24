import { normalizeStatus } from '@/lib/athleteStatus';
import { countText } from '@/lib/text';
import type { AthleteManagement } from '@/types/api';
import { ActionRow } from '../charts/ActionRow';
import { bit, t } from '@/i18n/t';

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
  const owners = total > requests.length && countText(requests.length, t('pessoa'), t('pessoas'));
  return (
    <ActionRow
      count={total}
      label={total === 1 ? t('inscrição espera a sua aprovação') : t`inscrições${owners ? bit` de ${owners}` : bit``} esperam a sua aprovação`}
      onClick={onOpen}
      className={className}
    />
  );
}
