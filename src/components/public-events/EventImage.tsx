import type { Event } from '@/lib/types/database';
import { bit, t } from '@/i18n/t';

interface EventImageProps {
  event: Event;
  /** O link da foto não abre mais */
  onBroken: () => void;
}

/** Só endereço de site ou do próprio sistema pode virar link */
const IS_ADDRESS = /^(https?:\/)?\//i;

/**
 * O cartaz inteiro, com teto na altura da tela. Tocar abre o arquivo original, onde dá para ampliar
 * com os dedos: a hora e os detalhes costumam estar só ali.
 */
export function EventImage({ event: { nome, foto_evento }, onBroken }: EventImageProps) {
  const isAddress = IS_ADDRESS.test(foto_evento!);
  return (
    <a
      {...(isAddress && { href: foto_evento!, target: '_blank', rel: 'noopener noreferrer' })}
      className="-mx-4 mt-4 block outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:mx-0 md:mt-0"
    >
      <img
        src={foto_evento!}
        alt={t`Cartaz do evento ${nome}${isAddress ? bit`. Abrir o arquivo` : bit``}`}
        onError={onBroken}
        className="max-h-[80vh] w-full object-contain [aspect-ratio:auto_4/5] md:max-h-[22.5rem] md:object-right-top lg:max-h-[27.5rem]"
      />
    </a>
  );
}
