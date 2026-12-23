import { publicFetch } from './publicFetch';

/** Texto que a organização publicou, ou null se ainda não há nenhum */
export async function fetchActivePrivacyPolicy(): Promise<string | null> {
  const [policy] = await publicFetch<{ termo_texto_portugues: string | null }>('termos_privacidade', {
    select: 'termo_texto_portugues',
    ativo: 'eq.true',
    order: 'data_criacao.desc',
    limit: '1',
  });
  return policy?.termo_texto_portugues?.trim() || null;
}
