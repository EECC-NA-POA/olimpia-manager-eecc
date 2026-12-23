import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Janela por cima de um passo do formulário: o "voltar" do celular fecha só ela.
 * Diferente do `useUrlPanel`, conserva o passo, que também fica guardado no histórico.
 */
export function useStepPanel() {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, [isOpen]);

  return {
    isOpen,
    open: () => {
      navigate({ pathname, search, hash }, { state });
      setIsOpen(true);
    },
    // No toque duplo a segunda vez já encontra a janela fechada, e não volta mais um passo
    close: () => { if (isOpen) navigate(-1); },
  };
}
