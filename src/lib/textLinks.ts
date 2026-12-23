/** Pedaço de um texto escrito à mão. Com `href`, é um endereço. */
interface TextPart {
  text: string;
  href?: string;
}

const ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"“”]+/gi;

/** Separa do texto os endereços http e https. A pontuação do fim da frase não faz parte do endereço. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const { 0: found, index } of text.matchAll(ADDRESS)) {
    const address = found.replace(found.includes('(') ? /[.,;:!?'’\]]+$/ : /[.,;:!?'’\])]+$/, '');
    parts.push({ text: text.slice(end, index) }, { text: address, href: /^www/i.test(address) ? `https://${address}` : address });
    end = index! + address.length;
  }
  return [...parts, { text: text.slice(end) }];
}

const YOUTUBE_VIDEO = /^https?:\/\/(?:(?:www|m)\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/i;

/** Identificador do vídeo, quando o endereço é de um vídeo do YouTube */
export const getYouTubeId = (address: string): string | undefined => address.match(YOUTUBE_VIDEO)?.[1];
