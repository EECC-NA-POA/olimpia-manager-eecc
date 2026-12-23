import type { ReactNode } from 'react';
import { useClosingTap } from '@/hooks/useSingleTap';

/** Botão da ação sempre à vista em lista longa: no celular, logo acima do menu de baixo */
export function ActionBar({ children }: { children: ReactNode }) {
  // Quem marca a pessoa do fim da tela tem a barra aparecendo debaixo do dedo: o segundo toque já inscreveria
  useClosingTap();

  return (
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 rounded-xl border bg-card p-3 shadow-lg lg:bottom-4">
      {children}
    </div>
  );
}
