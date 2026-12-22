import { AlertCircle } from 'lucide-react';

/** Erro que fica na tela, perto do botão. Aviso que some sozinho muita gente não consegue ler a tempo. */
export const FormAlert = ({ message, children }: { message: string; children?: React.ReactNode }) => (
  <div role="alert" className="space-y-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800">
    <p className="flex items-start gap-2">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {message}
    </p>
    {children}
  </div>
);
