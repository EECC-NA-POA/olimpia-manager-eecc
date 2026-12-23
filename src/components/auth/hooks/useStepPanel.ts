import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Janela por cima de um passo do formulário: o "voltar" do celular fecha só ela.
 * Diferente do `useUrlPanel`, conserva o passo, que também fica guardado no histórico.
 */
export function useStepPanel() {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  // Muda na hora do toque, antes de a tela redesenhar: o toque duplo não abre duas vezes nem volta dois passos
  const isInHistory = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleBack = () => {
      isInHistory.current = false;
      setIsOpen(false);
    };
    window.addEventListener('popstate', handleBack);
    return () => window.removeEventListener('popstate', handleBack);
  }, [isOpen]);

  const open = () => {
    if (isInHistory.current) return;
    isInHistory.current = true;
    navigate({ pathname, search, hash }, { state });
    setIsOpen(true);
  };

  const close = () => {
    if (!isInHistory.current) return;
    isInHistory.current = false;
    navigate(-1);
  };

  return { isOpen, open, close };
}
