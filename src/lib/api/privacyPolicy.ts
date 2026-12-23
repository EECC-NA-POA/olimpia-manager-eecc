import { publicFetch } from './publicFetch';

interface PolicyRow {
  termo_texto_portugues?: string | null;
  termo_texto?: string | null;
}

/** A coluna do texto já teve dois nomes: quem lê a tabela pede todas (`*`) e o texto sai daqui */
export const getPolicyText = (policy?: PolicyRow) => (policy?.termo_texto_portugues || policy?.termo_texto)?.trim() || null;

/** Texto que a organização publicou, ou null se ainda não há nenhum */
export async function fetchActivePrivacyPolicy(): Promise<string | null> {
  const [policy] = await publicFetch<PolicyRow>('termos_privacidade', {
    select: '*',
    ativo: 'eq.true',
    order: 'data_criacao.desc',
    limit: '1',
  });
  return getPolicyText(policy);
}
