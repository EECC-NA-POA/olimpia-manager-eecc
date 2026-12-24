import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AUTH_STORAGE_KEY } from '@/lib/supabase';
import { t } from '@/i18n/t';

/** Quem sai da tela sem salvar fica sabendo, e volta com um toque para onde estava. `isUnsaved` responde na hora da saída. */
export function useUnsavedNotice(isUnsaved: () => boolean, title: string, description = t('O que você fez continua guardado enquanto o site estiver aberto.')) {
  const navigate = useNavigate();
  const isUnsavedRef = useRef(isUnsaved);
  isUnsavedRef.current = isUnsaved;

  useEffect(() => {
    const { pathname, search } = window.location;
    return () => {
      // Quem saiu da conta não tem para onde voltar, e o rascunho é apagado
      if (!isUnsavedRef.current() || !localStorage.getItem(AUTH_STORAGE_KEY)) return;
      toast.warning(title, {
        id: title,
        description,
        action: { label: t('Voltar e terminar'), onClick: () => navigate({ pathname, search }) },
      });
    };
    // Só ao sair da tela
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
