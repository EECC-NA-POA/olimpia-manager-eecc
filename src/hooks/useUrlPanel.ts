import { useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/** Tela aberta por cima de uma lista e guardada na URL: o voltar do celular fecha só ela */
export function useUrlPanel(param: string) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const closedEntry = useRef<unknown>(null);

  return {
    value: params.get(param),
    open: (value: string) => setParams({ ...Object.fromEntries(params), [param]: value }, { state: { fromList: true } }),
    close: () => {
      // Quem abriu direto por este endereço não tem a lista antes no histórico
      if (state?.fromList) {
        // O segundo toque de um toque duplo voltaria mais uma tela
        if (closedEntry.current === window.history.state) return;
        closedEntry.current = window.history.state;
        // Cada passo de um formulário é uma entrada a mais, e a pergunta que estava aberta ao recarregar também
        return navigate(-1 - (state.formDepth ?? 0) - (window.history.state?.dialogEntry ?? 0));
      }
      const { [param]: _value, ...rest } = Object.fromEntries(params);
      setParams(rest, { replace: true });
    },
  };
}
