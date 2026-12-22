/** Erro que já traz a explicação para a pessoa ler */
export class ActionError extends Error {}

/** Explicação curta de por que a ação falhou. As funções do banco já respondem em português (código P0001). */
export const getActionErrorDescription = (error: unknown): string => {
  if (error instanceof ActionError) return error.message;
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'P0001' && message) return message;
  if (code === '42501') return 'Você não tem permissão para fazer esta mudança.';
  if (code === '23503') return 'Há outros registros ligados a este, como pontuação ou chamada, e por isso ele não pode ser apagado.';
  return 'Confira a internet e tente de novo.';
};
