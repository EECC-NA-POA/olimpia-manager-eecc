
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  onRetry: () => void;
  message?: string;
  /** Dentro de uma tela que já tem outro conteúdo */
  compact?: boolean;
}

export function ErrorState({ onRetry, message = "Não foi possível carregar", compact }: ErrorStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center space-y-4 px-4 py-8 text-center", compact ? "rounded-xl border bg-card" : "min-h-[40vh]")}>
      {!compact && <AlertTriangle className="h-12 w-12 text-amber-500" />}
      <p className="text-red-600 text-lg font-medium">{message}</p>
      <p className="text-muted-foreground text-center max-w-md">
        Verifique se o celular ou computador está com internet e tente de novo.
      </p>
      <Button variant="outline" onClick={onRetry} className="mt-4">
        Tentar novamente
      </Button>
    </div>
  );
}
