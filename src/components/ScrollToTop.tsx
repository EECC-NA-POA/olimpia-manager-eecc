import { useEffect, useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { SECTION_PARAM } from './navigation/tasks';

/** Tela nova abre no começo. No "voltar" o navegador devolve a pessoa ao ponto em que ela estava. */
export function ScrollToTop() {
  const { pathname, search, key } = useLocation();
  const section = new URLSearchParams(search).get(SECTION_PARAM);
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
    // Só quando muda a tela ou a seção: passo de formulário também passa pelo histórico
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, section]);

  // Tela, ficha ou pergunta nova: o segundo toque de um toque duplo não é para o que apareceu ali
  useLayoutEffect(ignoreSecondTap, [key]);

  return null;
}
