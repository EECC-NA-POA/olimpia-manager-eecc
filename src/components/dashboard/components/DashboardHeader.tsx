
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

interface DashboardHeaderProps {
  onRefresh: () => void;
  isRefreshing: boolean;
  title?: string;
}

export function DashboardHeader({ onRefresh, isRefreshing, title = "Painel do Organizador" }: DashboardHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 md:mb-8">
      <h1 className="text-xl font-bold leading-tight tracking-tight text-olimpics-text md:text-3xl">
        {title}
      </h1>
      <Button 
        onClick={onRefresh} 
        disabled={isRefreshing}
        className="bg-olimpics-green-primary hover:bg-olimpics-green-secondary text-white flex shrink-0 items-center justify-center gap-2 text-sm px-3 py-2"
        size="sm"
      >
        {isRefreshing ? (
          <>
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span className="whitespace-nowrap">Atualizando...</span>
          </>
        ) : (
          <>
            <RefreshCw className="h-4 w-4" />
            <span>Atualizar<span className="hidden md:inline"> Dados</span></span>
          </>
        )}
      </Button>
    </div>
  );
}
