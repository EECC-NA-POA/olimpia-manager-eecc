import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Event } from '@/lib/types/database';

interface EventImageProps {
  event: Event;
  /** O link da foto não abre mais */
  onBroken: () => void;
}

/**
 * O cartaz inteiro, em uma caixa de tamanho fixo: nada se mexe quando ele chega. Tocar abre ele
 * grande, porque a hora e os detalhes costumam estar só ali.
 */
export function EventImage({ event, onBroken }: EventImageProps) {
  const [isOpen, setIsOpen] = useState(false);
  const alt = `Cartaz do evento ${event.nome}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="-mx-4 mt-4 block aspect-[4/5] w-[calc(100%+2rem)] outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:mx-0 md:mt-0 md:aspect-auto md:h-[22.5rem] md:w-fit md:max-w-full md:justify-self-end lg:h-[27.5rem]"
      >
        <img src={event.foto_evento!} alt={`${alt}. Abrir grande`} onError={onBroken} className="h-full w-full object-contain md:w-auto md:max-w-full md:object-top" />
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl p-4 max-sm:w-full max-sm:rounded-none max-sm:border-0 max-sm:px-0">
          <DialogHeader className="pr-10 text-left max-sm:pl-4 max-sm:pr-14">
            <DialogTitle className="text-base">{event.nome}</DialogTitle>
            <DialogDescription className="sr-only">Cartaz do evento</DialogDescription>
          </DialogHeader>
          <img src={event.foto_evento!} alt={alt} className="w-full" />
        </DialogContent>
      </Dialog>
    </>
  );
}
