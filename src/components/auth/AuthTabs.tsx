import { ReactNode, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { LoginForm } from './LoginForm';
import { SignUpForm } from './SignUpForm';

type AuthTab = 'login' | 'register';

interface AuthTabsProps {
  className?: string;
  loginTriggerClassName?: string;
  registerTriggerClassName?: string;
  /** Aparece acima das abas em "Entrar". No cadastro some, para a pergunta caber na tela com o teclado aberto */
  aboveLogin?: ReactNode;
  /** Aparece abaixo do formulário de entrar */
  belowLogin?: ReactNode;
  /** Só para páginas que não saem sozinhas após o login (a /login sai: RedirectIfLoggedIn) */
  onSuccess?: () => void;
}

const CARD_CLASS = "border border-white/20 bg-white/95 shadow-lg backdrop-blur-sm";
const CONTENT_CLASS = "px-4 pt-6 md:px-6";

/** Abas "Entrar" e "Cadastre-se". */
export function AuthTabs({ className, loginTriggerClassName, registerTriggerClassName, aboveLogin, belowLogin, onSuccess }: AuthTabsProps) {
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<AuthTab>(requestedTab === 'register' ? 'register' : 'login');
  // Depois de aberto, o cadastro continua montado: ir a "Entrar" e voltar não apaga o que foi digitado
  const [registerOpened, setRegisterOpened] = useState(false);
  const [signUpStarted, setSignUpStarted] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');

  useEffect(() => {
    if (requestedTab === 'register' || requestedTab === 'login') setActiveTab(requestedTab);
  }, [requestedTab]);

  useEffect(() => {
    if (activeTab === 'register') setRegisterOpened(true);
  }, [activeTab]);

  const goToLogin = (email = '') => {
    setLoginEmail(email);
    setActiveTab('login');
    window.scrollTo({ top: 0 });
  };

  return (
    <Tabs value={activeTab} onValueChange={value => setActiveTab(value as AuthTab)} className={cn("w-full", className)}>
      {activeTab === 'login' && aboveLogin}
      {/* No meio do cadastro as abas saem: sobra espaço para a pergunta e o botão com o teclado aberto */}
      <TabsList
        className={cn(
          "grid w-full grid-cols-2 border border-white/20 bg-white/90 backdrop-blur-sm",
          activeTab === 'register' && signUpStarted && "hidden"
        )}
      >
        <TabsTrigger value="login" className={loginTriggerClassName}>Entrar</TabsTrigger>
        <TabsTrigger value="register" className={registerTriggerClassName}>Cadastre-se</TabsTrigger>
      </TabsList>

      <TabsContent value="login" className="space-y-4">
        <Card className={CARD_CLASS}>
          <CardContent className={CONTENT_CLASS}>
            <LoginForm initialEmail={loginEmail} onSuccess={onSuccess} />
          </CardContent>
        </Card>
        {belowLogin}
      </TabsContent>

      <TabsContent
        value="register"
        forceMount={registerOpened || undefined}
        className="data-[state=inactive]:hidden"
      >
        <Card className={CARD_CLASS}>
          <CardContent className={cn(CONTENT_CLASS, "pt-3")}>
            <SignUpForm onGoToLogin={goToLogin} onStartedChange={setSignUpStarted} onSuccess={onSuccess} />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
