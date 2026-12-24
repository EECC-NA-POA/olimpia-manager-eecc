import { t } from '@/i18n/t';

interface RoleHint {
  does: string;
  /** Completa "A pessoa deixa de..." */
  loses: string;
}

/** O que cada papel faz, em palavras de quem dá papéis. Por código: o nome é editável. */
export const ROLE_HINTS: Record<string, RoleHint | undefined> = {
  ADM: { does: t('Configura o evento e vê tudo.'), loses: t('configurar o evento') },
  ORG: { does: t('Cuida das inscrições, dos pagamentos e das equipes.'), loses: t('cuidar das inscrições, dos pagamentos e das equipes') },
  ORE: { does: t('O mesmo que Organização.'), loses: t('cuidar das inscrições, dos pagamentos e das equipes') },
  RDD: { does: t('Cuida dos atletas das sedes da delegação.'), loses: t('cuidar dos atletas da delegação') },
  JUZ: { does: t('Lança as notas.'), loses: t('lançar notas') },
  FMON: { does: t('Faz a chamada das modalidades que acompanha.'), loses: t('fazer a chamada das modalidades') },
  MST: { does: t('Cuida das contas de todos.'), loses: t('cuidar das contas e dos papéis') },
  ATL: { does: t('Compete nas modalidades.'), loses: t('aparecer como atleta') },
  PGR: { does: t('Assiste ao evento, sem competir.'), loses: t('aparecer como público') },
};

const CODES_IN_ORDER = Object.keys(ROLE_HINTS);

/** Na ordem acima: primeiro quem cuida do evento, depois quem se inscreve */
export const compareRoles = (first: string, second: string) => CODES_IN_ORDER.indexOf(first) - CODES_IN_ORDER.indexOf(second);
