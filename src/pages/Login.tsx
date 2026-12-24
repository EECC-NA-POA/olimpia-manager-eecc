import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import novaAcropoleLogo from '@/assets/brand/nova-acropole.webp';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { LoginForm } from '@/components/auth/LoginForm';
import { clearPendingEmail, forgetSignUp, readPendingEmail, savePendingEmail } from '@/components/auth/pendingConfirmation';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { readConfirmation } from '@/lib/access/recoveryLink';
import { cn } from '@/lib/utils';
import { describeUnsent, findUnsent } from '@/lib/waitingKeys';
import { rich, t } from '@/i18n/t';

type AuthTab = 'login' | 'register';

const LinkNotice = ({ result }: { result: 'confirmed' | 'expired' }) => (
  <p
    role="status"
    className={cn(
      "rounded-lg border p-3 text-base",
      result === 'confirmed' ? "border-green-300 bg-green-50 text-green-900" : "border-amber-300 bg-amber-50 text-amber-900"
    )}
  >
    {result === 'confirmed'
      ? t('E-mail confirmado. Agora é só entrar.')
      : t('Este link já foi usado ou venceu. Entre com a sua senha: se ainda faltar confirmar o e-mail, você pede outro aqui mesmo.')}
  </p>
);

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const { eventName, from } = (location.state ?? {}) as { eventName?: string; from?: string };
  const requestedTab = useSearchParams()[0].get('tab');

  const [linkResult, setLinkResult] = useState(() => readConfirmation(location.search, location.hash));
  const [emailToConfirm, setEmailToConfirm] = useState(() => linkResult ? null : readPendingEmail());
  const [activeTab, setActiveTab] = useState<AuthTab>(() =>
    requestedTab === 'register' || (!requestedTab && emailToConfirm) ? 'register' : 'login'
  );
  // Depois de aberto, o cadastro continua montado: ir a "Entrar" e voltar não apaga o que foi digitado
  const [registerOpened, setRegisterOpened] = useState(activeTab === 'register');
  const [signUpStarted, setSignUpStarted] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');

  // Não diz de quem: qualquer pessoa pode estar com o aparelho
  const [unsent] = useState(() => describeUnsent(findUnsent()));

  const isLogin = activeTab === 'login';
  // No meio do cadastro sobra só a pergunta, para ela e o botão caberem com o teclado aberto
  const showsTop = isLogin || (!signUpStarted && !emailToConfirm);

  const openTab = (tab: AuthTab) => {
    setActiveTab(tab);
    if (tab === 'register') setRegisterOpened(true);
  };

  useEffect(() => {
    if (requestedTab === 'register' || requestedTab === 'login') openTab(requestedTab);
  }, [requestedTab]);

  // Lida a resposta do link, ela sai do endereço: recarregar a página não repete o aviso
  useEffect(() => {
    const result = readConfirmation(location.search, location.hash);
    if (!result) return;
    forgetSignUp();
    setEmailToConfirm(null);
    setLinkResult(result);
    setActiveTab('login');
    navigate(location.pathname, { replace: true, state: location.state });
  }, [location, navigate]);

  const goToLogin = (email: string) => {
    setLoginEmail(email);
    setActiveTab('login');
    window.scrollTo({ top: 0 });
  };

  const changeEmailToConfirm = (email: string | null) => {
    if (email) savePendingEmail(email);
    else clearPendingEmail();
    setEmailToConfirm(email);
    window.scrollTo({ top: 0 });
  };

  /** Quem tocar em "Criar conta" depois disto começa do zero */
  const finishSignUp = () => {
    forgetSignUp();
    setEmailToConfirm(null);
    setRegisterOpened(false);
    goToLogin(emailToConfirm!);
  };

  return (
    <AuthLayout showsArt={isLogin}>
      <h1 className="sr-only">{isLogin ? t('Entrar') : t('Criar conta')}</h1>
      <Tabs value={activeTab} onValueChange={value => openTab(value as AuthTab)} className={cn(showsTop && "space-y-4")}>
        {showsTop && (
          <>
            {eventName ? (
              <p className={cn("text-base", isLogin ? "break-words" : "truncate")}>{rich`Para se inscrever em ${<strong>{eventName}</strong>}`}</p>
            ) : from && isLogin && (
              <p className="text-base">{t('Entre para continuar.')}</p>
            )}
            <TabsList className="sm:grid sm:auto-cols-fr">
              <TabsTrigger value="login">{t('Entrar')}</TabsTrigger>
              <TabsTrigger value="register">{t('Criar conta')}</TabsTrigger>
            </TabsList>
          </>
        )}

        <TabsContent value="login" forceMount className="space-y-4 data-[state=inactive]:hidden">
          {linkResult && <LinkNotice result={linkResult} />}
          {unsent && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-base text-amber-900">
              {t`Falta enviar ${unsent} deste aparelho. Entre com a conta de quem marcou.`}
            </p>
          )}
          <LoginForm key={loginEmail} initialEmail={loginEmail} />
          <div className="flex items-center justify-center gap-6 pt-2">
            <img src={eeccLogo} alt={t('Escola do Esporte com Coração')} className="h-14 w-14 object-contain" />
            <img src={novaAcropoleLogo} alt={t('Nova Acrópole Brasil')} className="h-14 w-14 object-contain" />
          </div>
        </TabsContent>

        <TabsContent value="register" forceMount={registerOpened || undefined} className="mt-0 data-[state=inactive]:hidden">
          <SignUpForm
            emailToConfirm={emailToConfirm}
            onEmailToConfirmChange={changeEmailToConfirm}
            onFinish={finishSignUp}
            onGoToLogin={goToLogin}
            onStartedChange={setSignUpStarted}
          />
        </TabsContent>
      </Tabs>
    </AuthLayout>
  );
}
