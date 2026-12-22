import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  /** Quando muda (ex.: a pessoa foi para outra tela), tenta mostrar o conteúdo de novo */
  resetKey?: string;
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

  public render() {
    if (!this.state.error) return this.props.children;

    return (
      <div role="alert" className="flex flex-col items-center justify-center min-h-[70vh] gap-4 px-4 text-center">
        <AlertTriangle className="h-12 w-12 text-amber-500" />
        <h1 className="text-xl font-semibold">Esta tela parou de funcionar</h1>
        <p className="text-base text-muted-foreground max-w-md">
          O que você já tinha salvo está guardado. Toque no botão para carregar de novo.
        </p>
        <button
          type="button"
          className="min-h-[44px] px-6 rounded-md bg-primary text-primary-foreground font-medium"
          onClick={() => window.location.reload()}
        >
          Carregar de novo
        </button>
        {import.meta.env.DEV && (
          <pre className="max-w-full overflow-auto text-left text-xs">{this.state.error.stack}</pre>
        )}
      </div>
    );
  }
}

export default ErrorBoundary;
