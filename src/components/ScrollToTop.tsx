import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** Página nova abre no começo. No "voltar" o navegador devolve a pessoa ao ponto em que ela estava. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
    // Só quando muda a página: aba e passo de formulário também passam pelo histórico
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return null;
}
