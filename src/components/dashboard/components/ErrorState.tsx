
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import { isRefusal } from "@/lib/api/actionErrors";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  onRetry: () => void;
  message?: string;
  /** Dentro de uma tela que já tem outro conteúdo */
  compact?: boolean;
}

export function ErrorState({ onRetry, message = "Não foi possível carregar", compact }: ErrorStateProps) {
  // Se o banco recusou a consulta, conferir a internet não resolve. O código na foto da tela diz a causa.
  const refusal = useQueryClient().getQueryCache().getAll()
    .filter(query => query.isActive()).map(query => query.state.error).find(isRefusal) as { code?: string } | undefined;

  return (
    <div className={cn("flex flex-col items-center justify-center space-y-4 px-4 py-8 text-center", compact ? "rounded-xl border bg-card" : "min-h-[40vh]")}>
      {!compact && <AlertTriangle className="h-12 w-12 text-amber-500" />}
      <p className="text-red-600 text-lg font-medium">{message}</p>
      <p className="text-muted-foreground text-center max-w-md">
        {refusal
          ? 'A sua internet está funcionando, mas o sistema não conseguiu ler estes dados. Tente de novo. Se continuar, mande uma foto desta tela para a organização.'
          : 'Verifique se o celular ou computador está com internet e tente de novo.'}
      </p>
      {refusal?.code && <p className="text-sm text-muted-foreground">Código do erro: {refusal.code}</p>}
      <Button variant="outline" onClick={onRetry} className="mt-4">
        Tentar novamente
      </Button>
    </div>
  );
}
