/**
 * Recado de atleta é a desistência antiga, com nome e justificativa: não é aviso para ninguém.
 * Quem separa é a tela: o banco recusa a consulta inteira quando o filtro traz um tipo que ele não conhece.
 */
export const isFromStaff = (authorType: string) => authorType !== 'atleta';
