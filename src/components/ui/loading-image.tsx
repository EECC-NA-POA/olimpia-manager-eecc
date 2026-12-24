import eeccLogo from '@/assets/brand/eecc.webp';
import { t } from '@/i18n/t';

interface LoadingImageProps {
  text?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function LoadingImage({ text = t('Carregando...'), size = 'md' }: LoadingImageProps) {
  const imgSize  = { sm: 'w-10 h-10', md: 'w-16 h-16', lg: 'w-24 h-24' }[size];
  const ringSize = { sm: 'w-16 h-16', md: 'w-24 h-24', lg: 'w-32 h-32' }[size];

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className={`relative flex items-center justify-center ${ringSize}`}>
        <div className="absolute inset-0 rounded-full border-[3px] border-olimpics-green-primary/20 border-t-olimpics-green-primary animate-spin" />
        <img src={eeccLogo} alt="" className={`${imgSize} object-contain`} />
      </div>
      {text && (
        <p className="text-sm font-medium text-olimpics-green-primary">{text}</p>
      )}
    </div>
  );
}
