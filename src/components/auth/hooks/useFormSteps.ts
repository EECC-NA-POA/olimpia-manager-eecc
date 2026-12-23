import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getDialogEntries, goBackScreens } from '@/hooks/useBackButton';

interface StepLocationState {
  formStep?: number;
  /** Quantas entradas do formulário há antes desta no histórico */
  formDepth?: number;
  /** Veio de outro passo só para corrigir este dado: ao continuar, volta para lá */
  formCorrecting?: number | null;
}

/** Passo guardado nesta entrada do histórico */
const getFormStep = (locationState: unknown) =>
  (locationState as StepLocationState | null)?.formStep ?? 0;

/** Quantas entradas voltar para chegar à primeira do formulário */
export const getFormDepth = (locationState: unknown) =>
  (locationState as StepLocationState | null)?.formDepth ?? 0;
/** Lido na hora: quem voltou pelo celular enquanto gravava já está em um passo antes do que a tela desenhou */
const getDepth = () => getFormDepth(window.history.state?.usr);

/**
 * Cada passo é uma entrada no histórico: o "voltar" do celular volta uma pergunta em vez de sair do formulário.
 * `restoredStep`: passo mais adiante a que as respostas recuperadas chegavam.
 */
export function useFormSteps(restoredStep = 0) {
  const location = useLocation();
  const navigate = useNavigate();
  const [furthestStep, setFurthestStep] = useState(restoredStep);

  const requestedStep = getFormStep(location.state);
  const { formCorrecting = null }: StepLocationState = location.state ?? {};
  // Depois de recarregar a página o formulário está vazio, mas o histórico ainda aponta um passo adiante
  const step = Math.min(requestedStep, furthestStep);
  const correctingFrom = furthestStep > 0 ? formCorrecting : null;

  const goTo = (target: number, { correcting = null as number | null, replace = false } = {}) => {
    setFurthestStep(current => Math.max(current, target));
    navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      {
        // Uma pergunta aberta por cima, como "Termina no dia seguinte?", dá o lugar dela ao próximo passo
        replace: replace || getDialogEntries() > 0,
        state: { ...location.state, formStep: target, formDepth: getDepth() + (replace ? 0 : 1), formCorrecting: correcting },
      }
    );
  };

  useEffect(() => {
    // Sem ter como seguir de onde parou, recomeça na primeira entrada: senão o "voltar" passaria pelas outras sem mudar nada
<<<<<<< HEAD
    if (furthestStep === 0 && getDepth() > 0) goBackScreens(getDepth());
=======
    if (furthestStep === 0 && depth > 0) goBackScreens(depth);
>>>>>>> 135b171b4a44935077e275e67a115386ee46e345
    else if (requestedStep > furthestStep) goTo(furthestStep, { replace: true });
    // Só ao abrir o formulário
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    step,
    furthestStep,
    /** Resposta que está sendo corrigida, ou null no caminho normal */
    correctingFrom,
    goBack: () => goBackScreens(),
    goNext: (target: number) => goTo(target),
    correct: (target: number) => goTo(target, { correcting: target }),
    /** A correção abriu mais uma pergunta: ela entra no lugar desta, e o fim continua sendo voltar para a revisão */
    continueCorrection: (target: number) => goTo(target, { correcting: correctingFrom, replace: true }),
    finishCorrection: () => goBackScreens(),
    /** Volta à primeira entrada, para o "voltar" seguinte já sair do formulário */
    rewind: () => { if (getDepth() > 0) goBackScreens(getDepth()); },
  };
}
