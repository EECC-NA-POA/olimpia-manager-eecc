/** Pelo que a pessoa respondeu no cadastro. Sem resposta, não se sabe. */
export const isWoman = (gender: string | null | undefined) => gender ? /^fem/i.test(gender) : undefined;
/** Quem aparece no desenho de uma prova ou de uma equipe, pela categoria. Na mista não há resposta: aparecem os dois. */
export const isWomenOnly = (category: string | null | undefined) => isWoman(category) || (/^masc/i.test(category ?? '') ? false : undefined);
