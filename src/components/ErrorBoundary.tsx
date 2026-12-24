import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageLoadError } from '@/lib/lazyPage';
import { bit, t } from '@/i18n/t';

interface Props {
  children: ReactNode;
  /** Quando muda (ex.: a pessoa foi para outra tela), tenta mostrar o conteúdo de novo */
  resetKey?: string;
  /** Com o menu em volta: tenta só esta tela, sem recarregar o sistema */
  onRetry?: () => void;
  /** Só um pedaço da tela: se parar, fica isto no lugar dele e o resto continua */
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = { error: null };

  public static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Erro não tratado na tela:', error, errorInfo);
  }

  public componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  private retry = () => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  public render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    const isMissing = this.state.error instanceof PageLoadError;
    // Tela que não baixou: só volta recarregando
    const onRetry = isMissing ? undefined : this.props.onRetry;

    return (
      <div role="alert" className="flex flex-col items-center justify-center min-h-[70vh] gap-4 px-4 text-center">
        <AlertTriangle className="h-12 w-12 text-amber-500" />
        <h2 className="font-display text-[1.75rem] font-semibold leading-tight">{isMissing ? t('Não foi possível abrir esta tela') : t('Esta tela parou de funcionar')}</h2>
        <p className="max-w-md">
          {t`O que você já tinha salvo está guardado. ${onRetry ? bit`Tente de novo ou escolha outra tela no menu.` : bit`Toque no botão para carregar de novo.`}`}
        </p>
        <div className="flex w-full max-w-xs flex-col gap-3">
          <Button size="lg" className="min-h-12 text-base" onClick={onRetry ? this.retry : () => window.location.reload()}>
            {onRetry ? t('Tentar de novo') : t('Carregar de novo')}
          </Button>
          {/* Link comum, e não do roteador: recarrega o sistema inteiro */}
          <Button asChild size="lg" variant="outline" className="min-h-12 text-base"><a href="/">{t('Ir para o início')}</a></Button>
        </div>
        {import.meta.env.DEV && (
          <pre className="max-w-full overflow-auto text-left text-xs">{this.state.error.stack}</pre>
        )}
      </div>
    );
  }
}

export default ErrorBoundary;
