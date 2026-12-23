import { useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

/** Tela aberta por cima de uma lista e guardada na URL: o voltar do celular fecha só ela */
export function useUrlPanel(param: string) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const closedEntry = useRef<unknown>(null);

  return {
    value: params.get(param),
    // Aberta de dentro de uma janela (useBackButton), entra no lugar dela: o voltar cai direto na lista
    open: (value: string) => setParams({ ...Object.fromEntries(params), [param]: value }, { state: { fromList: true }, replace: !!window.history.state?.dialogEntry }),
    close: () => {
      // Endereço e histórico lidos na hora: quem voltou pelo celular enquanto gravava já fechou, ou está um passo antes
      const current = new URLSearchParams(window.location.search);
      if (!current.has(param)) return;
      const entry = window.history.state;
      // Quem abriu direto por este endereço não tem a lista antes no histórico
      if (entry?.usr?.fromList) {
        // O segundo toque de um toque duplo voltaria mais uma tela
        if (closedEntry.current === entry) return;
        closedEntry.current = entry;
        // Cada passo de um formulário é uma entrada a mais, e a pergunta que estava aberta ao recarregar também
        return navigate(-1 - (entry.usr.formDepth ?? 0) - (entry.dialogEntry ?? 0));
      }
      current.delete(param);
      setParams(current, { replace: true });
    },
    /** Troca o que está aberto sem criar mais um "voltar" */
    replace: (value: string) => setParams({ ...Object.fromEntries(params), [param]: value }, { replace: true, state: window.history.state?.usr }),
  };
}
