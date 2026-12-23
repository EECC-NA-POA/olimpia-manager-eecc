import { useNavigate, useSearchParams } from 'react-router-dom';

/** Tela aberta por cima de uma lista e guardada na URL: o voltar do celular fecha só ela */
export function useUrlPanel(param: string) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  return {
    value: params.get(param),
    open: (value: string) => setParams({ ...Object.fromEntries(params), [param]: value }, { state: { fromList: true } }),
    close: () => {
      // Endereço e histórico lidos na hora: quem voltou pelo celular enquanto gravava já fechou, ou está um passo antes
      const current = new URLSearchParams(window.location.search);
      if (!current.has(param)) return;
      const state = window.history.state?.usr;
      // Quem abriu direto por este endereço não tem a lista antes no histórico. Cada passo de um formulário é uma entrada a mais.
      if (state?.fromList) return navigate(-1 - (state.formDepth ?? 0));
      current.delete(param);
      setParams(current, { replace: true });
    },
  };
}
