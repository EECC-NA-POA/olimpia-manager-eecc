
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface ErrorStateProps {
  onRetry: () => void;
  message?: string;
}

export function ErrorState({ onRetry, message = "Não foi possível carregar" }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[40vh] space-y-4 px-4 py-8 text-center">
      <AlertTriangle className="h-12 w-12 text-amber-500" />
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
