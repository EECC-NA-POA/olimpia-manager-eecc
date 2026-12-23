interface RoleHint {
  does: string;
  /** Completa "A pessoa deixa de..." */
  loses: string;
}

/** O que cada papel faz, em palavras de quem dá papéis. Por código: o nome é editável. */
export const ROLE_HINTS: Record<string, RoleHint | undefined> = {
  ADM: { does: 'Configura o evento e vê tudo.', loses: 'configurar o evento' },
  ORG: { does: 'Cuida das inscrições, dos pagamentos e das equipes.', loses: 'cuidar das inscrições, dos pagamentos e das equipes' },
  ORE: { does: 'O mesmo que Organização.', loses: 'cuidar das inscrições, dos pagamentos e das equipes' },
  RDD: { does: 'Cuida dos atletas das sedes da delegação.', loses: 'cuidar dos atletas da delegação' },
  JUZ: { does: 'Lança as notas.', loses: 'lançar notas' },
  FMON: { does: 'Faz a chamada das modalidades que acompanha.', loses: 'fazer a chamada das modalidades' },
  MST: { does: 'Cuida das contas de todos.', loses: 'cuidar das contas e dos papéis' },
  ATL: { does: 'Compete nas modalidades.', loses: 'aparecer como atleta' },
  PGR: { does: 'Assiste ao evento, sem competir.', loses: 'aparecer como público' },
};

const CODES_IN_ORDER = Object.keys(ROLE_HINTS);

/** Na ordem acima: primeiro quem cuida do evento, depois quem se inscreve */
export const compareRoles = (first: string, second: string) => CODES_IN_ORDER.indexOf(first) - CODES_IN_ORDER.indexOf(second);
