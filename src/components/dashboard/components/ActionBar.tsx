import type { ReactNode } from 'react';
import { useClosingTap } from '@/hooks/useSingleTap';

/** Botão da ação sempre à vista em lista longa: no celular, logo acima do menu de baixo */
export const ActionBar = ({ children }: { children: ReactNode }) => {
  // A barra sai da tela ao desfazer: o segundo toque marcaria a linha que estava atrás dela
  useClosingTap();
  return (
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 rounded-xl border bg-card p-3 shadow-lg lg:bottom-4">
      {children}
    </div>
  );
};
