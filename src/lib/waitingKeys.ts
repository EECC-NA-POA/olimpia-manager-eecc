import { t } from '@/i18n/t';

/**
 * Onde fica, no aparelho, o que ainda não subiu. Este arquivo não carrega nada:
 * a moldura e a tela de entrar perguntam por aqui, sem baixar o painel do juiz.
 */
export const MARKS_KEY = 'fila-do-juiz:1:';
/** O formato de antes, que a fila ainda traz para o novo */
export const OLD_MARKS_KEY = 'marcas-a-enviar:';
export const ROLL_CALLS_KEY = 'chamada-a-enviar:';

/** O que falta enviar deste aparelho, contando o que o sistema não aceitou. Sem `userId`, de qualquer conta. */
export function findUnsent(userId?: string): { marks: boolean; rollCalls: boolean } {
  try {
    const has = (prefix: string, isUnsent: (text: string) => boolean) => Object.keys(localStorage)
      .some(key => key.startsWith(userId ? `${prefix}${userId}:` : prefix) && isUnsent(localStorage.getItem(key) ?? ''));
    return {
      marks: has(MARKS_KEY, text => !!text) || has(OLD_MARKS_KEY, text => text.length > 2),
      // A que já subiu com parte de fora só espera ser lida
      rollCalls: has(ROLL_CALLS_KEY, text => !!text && !text.includes('"overruled":')),
    };
  } catch {
    // Navegador que não deixa guardar: nada ficou nele
    return { marks: false, rollCalls: false };
  }
}

/** "marcas", "a chamada", "marcas e a chamada". Nulo: não falta nada. */
export function describeUnsent({ marks, rollCalls }: ReturnType<typeof findUnsent>): string | null {
  return marks && rollCalls ? t('marcas e a chamada') : marks ? t('marcas') : rollCalls ? t('a chamada') : null;
}

/** O que falta, na frase do alto da tela */
export const toNotice = (unsent: string | null) => unsent && t`Falta enviar ${unsent}. Deixe o site aberto.`;
