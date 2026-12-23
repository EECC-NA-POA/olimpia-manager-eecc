/** Pelo que a pessoa respondeu no cadastro. Sem resposta, não se sabe. */
export const isWoman = (gender: string | null | undefined) => gender ? /^fem/i.test(gender) : undefined;
