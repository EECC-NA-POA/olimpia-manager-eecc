/** Explicação curta de por que a ação falhou. As funções do banco já respondem em português (código P0001). */
export const getActionErrorDescription = (error: unknown): string => {
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'P0001' && message) return message;
  if (code === '42501') return 'Você não tem permissão para fazer esta mudança.';
  return 'Confira a internet e tente de novo.';
};
