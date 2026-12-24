import { t, tSaved } from '@/i18n/t';

/** Erro que já traz a explicação para a pessoa ler */
export class ActionError extends Error {}

/** O banco leu e não aceitou. O resto é internet, login a renovar ou servidor cheio: tentar de novo resolve. */
export const isRefusal = (error: unknown) => error instanceof ActionError || /^(22|23|42|P0|PGRST[12])/.test((error as { code?: string } | null)?.code ?? '');

/** Explicação curta de por que a ação falhou. As funções do banco já respondem em português (código P0001). */
export const getActionErrorDescription = (error: unknown): string => {
  if (error instanceof ActionError) return error.message;
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'P0001' && message) return tSaved(message);
  if (code === '42501') return t('Você não tem permissão para fazer esta mudança.');
  if (code === '23503' && !message?.startsWith('insert')) return t('Há outros registros ligados a este, como pontuação ou chamada, e por isso ele não pode ser apagado.');
  if (isRefusal(error)) return t`O sistema não aceitou. Confira o que foi preenchido e, se continuar, avise a organização. Código do erro: ${code}.`;
  return t('Confira a internet e tente de novo.');
};
