import type { SituationKind } from './publicEvents';

export interface EventViewer {
  isLoggedIn: boolean;
  needsBranch: boolean;
  isRegistered: boolean;
  /** Inscrito, com papel no evento ou Master */
  canAccess: boolean;
  /** Indefinido quando o evento não está na lista da pessoa */
  hasBranchPermission?: boolean;
  hasOptions: boolean;
}

export type EventActionKind = 'open' | 'enroll' | 'sign-in' | 'choose-branch' | 'share' | 'my-events' | 'all-events';

export interface EventAction {
  /** Por que o botão é este. Vazio quando não há o que explicar. */
  note: string;
  action?: EventActionKind;
  label?: string;
}

const OTHER_EVENTS: EventAction = { note: '', action: 'all-events', label: 'Ver outros eventos' };

/** O que a pessoa pode fazer neste evento agora */
export function getEventAction(situation: { kind: SituationKind; text: string; canEnroll: boolean }, viewer: EventViewer): EventAction {
  const { kind, text, canEnroll } = situation;

  if (viewer.canAccess) {
    return { note: viewer.isRegistered ? 'Você está inscrito neste evento' : 'Você faz parte da equipe deste evento', action: 'open', label: 'Abrir o evento' };
  }
  if (kind === 'testing') return { note: 'A organização ainda está preparando esta página' };
  if (kind === 'upcoming') return { note: text, action: 'share', label: 'Enviar no WhatsApp' };
  if (kind === 'happening' && !canEnroll) return { ...OTHER_EVENTS, note: 'Acontecendo agora. As inscrições já terminaram' };
  if (!canEnroll) return { ...OTHER_EVENTS, note: text };

  if (!viewer.isLoggedIn) return { note: text, action: 'sign-in', label: 'Quero me inscrever' };
  if (viewer.needsBranch) return { note: 'Escolha a sua sede para continuar', action: 'choose-branch', label: 'Escolher minha sede' };
  if (viewer.hasBranchPermission === false) {
    return { note: 'Este evento não está liberado para a sua sede', action: 'my-events', label: 'Ver eventos da minha sede' };
  }
  if (!viewer.hasOptions) return { ...OTHER_EVENTS, note: 'A organização ainda não liberou as inscrições' };
  return { note: text, action: 'enroll', label: 'Quero me inscrever' };
}
