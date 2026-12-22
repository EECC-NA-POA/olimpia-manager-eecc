import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button, ButtonProps } from '@/components/ui/button';
import { copyText } from '@/lib/utils/copyText';

interface CopyButtonProps extends Omit<ButtonProps, 'onClick'> {
  text: string;
}

/** Botão de copiar que confirma no próprio lugar e ensina o caminho manual quando o navegador não deixa. */
export function CopyButton({ text, children, ...props }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!(await copyText(text))) {
      toast.error('O celular não deixou copiar', { description: 'Segure o dedo sobre o texto e escolha Copiar.' });
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <Button {...props} onClick={handleCopy}>
      {copied ? <Check /> : <Copy />}
      <span aria-live="polite">{copied ? 'Copiado!' : children}</span>
    </Button>
  );
}
