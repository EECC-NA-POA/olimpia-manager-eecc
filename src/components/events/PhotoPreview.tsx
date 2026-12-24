import { useState } from 'react';
import { t } from '@/i18n/t';

const Preview = ({ url }: { url: string }) => {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (state === 'failed') {
    return <p className="text-sm font-medium text-red-700">{t('Este link não abre uma foto. Abra a foto no navegador, copie o endereço da imagem e cole aqui.')}</p>;
  }
  return (
    <img
      src={url}
      alt={t('Foto do evento')}
      onLoad={() => setState('ready')}
      onError={() => setState('failed')}
      className={state === 'ready' ? 'max-h-48 w-full rounded-md bg-muted object-contain' : 'sr-only'}
    />
  );
};

/** Mostra a foto do link digitado, ou avisa que ele não é de uma foto */
export const PhotoPreview = ({ url }: { url: string | null | undefined }) =>
  url?.trim() ? <Preview key={url.trim()} url={url.trim()} /> : null;
