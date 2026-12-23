import { useEffect, useReducer, useRef } from 'react';

const getEntry = (): number => window.history.state?.dialogEntry ?? 0;

/** Janelas que fecham juntas voltam de uma vez até aqui: de dois pedidos seguidos o navegador só atende um */
let closeTo = Infinity;
const closeEntries = () => {
  // Quem já foi para outra tela não tem mais entrada de janela, e não volta para esta
  if (closeTo < getEntry()) window.history.go(closeTo - getEntry());
  closeTo = Infinity;
};

/**
 * Janela aberta: cada pergunta dela é uma entrada no histórico. O "voltar" do celular chama `onBack`,
 * que volta uma pergunta ou fecha a janela, em vez de sair da tela.
 */
export function useBackButton(entryCount: number, onBack: () => void) {
  // Recarregar a página com a janela aberta deixa uma entrada antiga no histórico: conta a partir dela
  const base = useRef(getEntry());
  const current = useRef(0);
  const handler = useRef(onBack);
  const isOpen = useRef(false);
  const [, render] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    handler.current = onBack;
    if (current.current > entryCount) window.history.go(entryCount - current.current);
    for (let entry = current.current + 1; entry <= entryCount; entry += 1) {
      window.history.pushState({ ...window.history.state, dialogEntry: base.current + entry }, '');
    }
    current.current = entryCount;
  });

  useEffect(() => {
    isOpen.current = true;
    const handlePop = () => {
      const entry = Math.max(getEntry() - base.current, 0);
      if (entry >= current.current) return;
      current.current = entry;
      handler.current();
      // Se a janela continuou aberta (gravando, por exemplo), a entrada precisa voltar para o histórico
      render();
    };
    window.addEventListener('popstate', handlePop);
    return () => {
      isOpen.current = false;
      window.removeEventListener('popstate', handlePop);
      // Em desenvolvimento o React desmonta e monta de novo na mesma hora: só limpa se a janela fechou mesmo
      setTimeout(() => {
        if (isOpen.current || current.current === 0) return;
        if (closeTo === Infinity) setTimeout(closeEntries);
        closeTo = Math.min(closeTo, base.current);
      });
    };
  }, []);
}
