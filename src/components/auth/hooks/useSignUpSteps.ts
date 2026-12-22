import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

interface SignUpLocationState {
  signUpStep?: number;
  /** Veio de outro passo só para corrigir um dado: ao continuar, volta para lá */
  signUpCorrecting?: boolean;
}

/** Passo do cadastro guardado nesta entrada do histórico. Antes dela há pelo menos esse número de entradas do cadastro. */
export const getSignUpStep = (locationState: unknown) =>
  (locationState as SignUpLocationState | null)?.signUpStep ?? 0;

/** Cada passo é uma entrada no histórico: o "voltar" do celular volta uma pergunta em vez de sair do cadastro. */
export function useSignUpSteps() {
  const location = useLocation();
  const navigate = useNavigate();
  const [furthestStep, setFurthestStep] = useState(0);

  const requestedStep = getSignUpStep(location.state);
  // Depois de recarregar a página o formulário está vazio, mas o histórico ainda aponta um passo adiante
  const step = Math.min(requestedStep, furthestStep);
  const isCorrecting = step > 0 && !!(location.state as SignUpLocationState | null)?.signUpCorrecting;

  const goTo = (target: number, { correcting = false, replace = false } = {}) => {
    setFurthestStep(current => Math.max(current, target));
    navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      { replace, state: { ...location.state, signUpStep: target, signUpCorrecting: correcting } }
    );
  };

  useEffect(() => {
    if (requestedStep > 0) goTo(0, { replace: true });
    // Só ao abrir o cadastro
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    step,
    goBack: () => navigate(-1),
    goNext: () => (isCorrecting ? navigate(-1) : goTo(step + 1)),
    correct: (target: number) => goTo(target, { correcting: true }),
  };
}
