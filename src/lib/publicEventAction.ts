import type { AuthUser, UserRole } from '@/types/auth';
import { ATHLETE_DASHBOARD, getAthleteDashboardLabel } from './access/athleteDashboard';
import { getHomePath } from './access/roles';
import type { PublicSituation } from './publicEvents';
import { bit, t } from '@/i18n/t';

export interface EventViewer {
  isLoggedIn: boolean;
  needsBranch: boolean;
  isRegistered: boolean;
  /** Inscrito, com papel no evento ou Master */
  canAccess: boolean;
  /** Indefinido quando não dá para saber se a sede da pessoa participa */
  hasBranchPermission?: boolean;
  /** Nome da sede da pessoa, ou da que ela escolheu nas páginas públicas */
  branchName?: string;
  hasOptions: boolean;
  /** Onde ficam as crianças de quem já entra no evento. Indefinido quando é a tela que abre primeiro. */
  childrenScreen?: string;
}

/** O evento com a situação de quem entrou */
interface PersonalEvent {
  isRegistered: boolean;
  canAccess: boolean;
  hasBranchPermission: boolean;
  enrollmentOptions: unknown[];
  roles: Pick<UserRole, 'nome' | 'codigo'>[];
}

const getChildrenScreen = ({ roles }: PersonalEvent, user: Pick<AuthUser, 'is_master'>) => {
  const viewer = { papeis: roles as UserRole[], is_master: user.is_master };
  const label = getAthleteDashboardLabel(viewer);
  return label && getHomePath(viewer) === ATHLETE_DASHBOARD ? undefined : label ?? t('Meu perfil');
};

/** Sem a situação da pessoa, ninguém é dado como inscrito nem como liberado */
export const getViewer = (user: Pick<AuthUser, 'is_master'> | null, needsBranch: boolean, personal: PersonalEvent | undefined): EventViewer => ({
  isLoggedIn: !!user,
  needsBranch,
  isRegistered: !!personal?.isRegistered,
  canAccess: !!personal?.canAccess,
  hasBranchPermission: personal?.hasBranchPermission,
  hasOptions: !!personal?.enrollmentOptions.length,
  childrenScreen: user && personal && getChildrenScreen(personal, user),
});

export type EventActionKind = 'open' | 'enroll' | 'sign-in' | 'choose-branch' | 'share' | 'own-events' | 'all-events';

export interface EventAction {
  /** Por que o botão é este. Vazio quando não há o que explicar. */
  note: string;
  action?: EventActionKind;
  label?: string;
  /** O caminho de quem quer inscrever uma criança */
  childHint?: string;
}

const OTHER_EVENTS: EventAction = { note: '', action: 'all-events', label: t('Ver outros eventos') };
const CHILD_RULE = t('Criança de até 12 anos é inscrita por um adulto:');

/** O que a pessoa pode fazer neste evento agora */
export function getEventAction({ kind, text, canEnroll }: PublicSituation, viewer: EventViewer): EventAction {
  if (viewer.canAccess) {
    return {
      note: viewer.isRegistered ? t('Sua inscrição está feita') : t('Você faz parte da equipe deste evento'),
      action: 'open',
      label: t('Abrir o evento'),
      childHint: canEnroll
        ? t`${CHILD_RULE} abra o evento e${viewer.childrenScreen ? bit`, em “${viewer.childrenScreen}”,` : bit``} toque em “Inscrever uma criança”.`
        : undefined,
    };
  }
  if (kind === 'testing') return { note: t('A organização ainda está preparando esta página') };
  if (kind === 'happening' && !canEnroll) return { ...OTHER_EVENTS, note: t('As inscrições já terminaram') };
  if (!canEnroll && kind !== 'upcoming') return { ...OTHER_EVENTS, note: text };
  if (viewer.hasBranchPermission === false) {
    return {
      note: t`A sua sede${viewer.branchName ? bit`, ${viewer.branchName},` : bit``} não participa deste evento`,
      action: 'own-events',
      label: t('Ver eventos da minha sede'),
    };
  }
  if (kind === 'upcoming') return { note: t('Guarde este link e volte quando as inscrições abrirem'), action: 'share', label: t('Enviar no WhatsApp') };

  if (!viewer.isLoggedIn) {
    return { note: text, action: 'sign-in', label: t('Quero me inscrever'), childHint: t`${CHILD_RULE} primeiro a sua conta, depois o cadastro dela.` };
  }
  if (viewer.needsBranch) return { note: t('Escolha a sua sede para continuar'), action: 'choose-branch', label: t('Escolher minha sede') };
  if (!viewer.hasOptions) return { ...OTHER_EVENTS, note: t('A organização ainda não liberou as inscrições') };
  return { note: text, action: 'enroll', label: t('Quero me inscrever'), childHint: t`${CHILD_RULE} primeiro a sua inscrição e depois, dentro do evento, “Inscrever uma criança”.` };
}
