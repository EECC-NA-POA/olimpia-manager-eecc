import { useSearchParams } from 'react-router-dom';
import { goBackScreens } from './useBackButton';
import { ignoreSecondTap } from './useSingleTap';

/** Tela aberta por cima de uma lista e guardada na URL: o voltar do celular fecha só ela */
export function useUrlPanel(param: string) {
  const [params, setParams] = useSearchParams();

  return {
    value: params.get(param),
    open: (value: string) => {
      ignoreSecondTap();
      setParams({ ...Object.fromEntries(params), [param]: value }, { state: { fromList: true } });
    },
    close: () => {
      // Endereço e histórico lidos na hora: quem voltou pelo celular enquanto gravava já fechou, ou está um passo antes
      const current = new URLSearchParams(window.location.search);
      if (!current.has(param)) return;
      // Cada passo de um formulário é uma entrada a mais
      const { fromList, formDepth = 0 } = window.history.state?.usr ?? {};
      if (fromList) return goBackScreens(1 + formDepth);
      // Quem abriu direto por este endereço não tem a lista antes no histórico
      current.delete(param);
      goBackScreens(formDepth, () => setParams(current, { replace: true }));
    },
    /** Troca o que está aberto sem criar mais um "voltar" */
    replace: (value: string) => setParams({ ...Object.fromEntries(params), [param]: value }, { replace: true, state: window.history.state?.usr }),
  };
}
