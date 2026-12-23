import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

/** Quem sai da tela sem salvar fica sabendo, e volta com um toque para onde estava. `isUnsaved` responde na hora da saída. */
export function useUnsavedNotice(isUnsaved: () => boolean, title: string) {
  const navigate = useNavigate();
  const isUnsavedRef = useRef(isUnsaved);
  isUnsavedRef.current = isUnsaved;

  useEffect(() => {
    const { pathname, search } = window.location;
    return () => {
      if (!isUnsavedRef.current()) return;
      toast.warning(title, {
        description: 'O que você fez continua guardado neste aparelho.',
        action: { label: 'Voltar e terminar', onClick: () => navigate({ pathname, search }) },
      });
    };
    // Só ao sair da tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
