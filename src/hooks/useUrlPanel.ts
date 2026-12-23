import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/** Tela aberta por cima de uma lista e guardada na URL: o voltar do celular fecha só ela */
export function useUrlPanel(param: string) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  return {
    value: params.get(param),
    // Aberta de dentro de uma janela (useBackButton), entra no lugar dela: o voltar cai direto na lista
    open: (value: string) => setParams({ ...Object.fromEntries(params), [param]: value }, { state: { fromList: true }, replace: !!window.history.state?.dialogEntry }),
    close: () => {
      // Quem abriu direto por este endereço não tem a lista antes no histórico. Cada passo de um formulário é uma entrada a mais.
      if (state?.fromList) return navigate(-1 - (state.formDepth ?? 0));
      const { [param]: _value, ...rest } = Object.fromEntries(params);
      setParams(rest, { replace: true });
    },
  };
}
