import type { ReactNode } from 'react';

/** Botão da ação sempre à vista em lista longa: no celular, logo acima do menu de baixo */
export const ActionBar = ({ children }: { children: ReactNode }) => (
  <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 rounded-xl border bg-card p-3 shadow-lg md:bottom-4">
    {children}
  </div>
);
