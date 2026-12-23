import { publicFetch } from './publicFetch';

/** Texto que a organização publicou, ou null se ainda não há nenhum */
export async function fetchActivePrivacyPolicy(): Promise<string | null> {
  // A coluna do texto já teve dois nomes: pedir todas funciona com qualquer um deles
  const [policy] = await publicFetch<{ termo_texto_portugues?: string | null; termo_texto?: string | null }>('termos_privacidade', {
    select: '*',
    ativo: 'eq.true',
    order: 'data_criacao.desc',
    limit: '1',
  });
  return (policy?.termo_texto_portugues || policy?.termo_texto)?.trim() || null;
}
