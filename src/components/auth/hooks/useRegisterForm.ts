import { useRef, useState } from 'react';
import { toast } from "sonner";
import { useAuth } from '@/contexts/AuthContext';
import { registerPrivacyAcceptance } from '@/lib/auth/privacyAcceptance';
import { hasPendingEventPage } from '@/lib/access/returnTo';
import { onlyDigits } from '@/lib/masks';
import type { SignUpProfile, SignUpResult } from '@/types/auth';
import type { RegisterFormData } from '../types/form-types';
import { formatBirthDate } from '../utils/registrationUtils';

const toProfile = (values: RegisterFormData): SignUpProfile => ({
  nome_completo: values.nome.trim().replace(/\s+/g, ' '),
  telefone: onlyDigits(values.telefone),
  ddi: values.ddi,
  tipo_documento: values.tipo_documento,
  numero_documento: values.tipo_documento === 'CPF' ? onlyDigits(values.numero_documento) : values.numero_documento.trim(),
  genero: values.genero,
  data_nascimento: formatBirthDate(values.data_nascimento)!,
  estado: values.state,
  pais: values.country,
  filial_id: values.branchId,
});

/** Cria a conta. Com sessão aberta, quem leva à escolha do evento é o RedirectIfLoggedIn. */
export const useRegisterForm = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  // O estado só chega no próximo desenho da tela; dois toques rápidos passariam por ele
  const submittingRef = useRef(false);
  const { signUp } = useAuth();

  const register = async (values: RegisterFormData): Promise<SignUpResult | null> => {
    if (submittingRef.current) return null;
    submittingRef.current = true;
    // Antes de criar a conta: com a sessão aberta, a volta para a página do evento já é usada
    const cameFromEventPage = hasPendingEventPage();
    setIsSubmitting(true);
    try {
      const result = await signUp(values.email, values.password, toProfile(values));
      if (result.status === 'signed_in') {
        if (result.profileSaved) {
          toast.success(cameFromEventPage ? 'Cadastro concluído! Agora confirme a sua inscrição.' : 'Cadastro concluído! Agora escolha o evento.');
        } else {
          toast.error('Sua conta foi criada, mas não conseguimos gravar os seus dados. Avise a organização do evento.', { duration: 20000 });
        }
        await registerPrivacyAcceptance(result.userId)
          .catch(error => console.error('Não foi possível gravar o aceite de privacidade:', error));
      }
      return result;
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return { isSubmitting, register };
};
