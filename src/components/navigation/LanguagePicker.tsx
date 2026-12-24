import { Languages } from 'lucide-react';
import { changeLanguage, getLanguage, HAS_LANGUAGES, LANGUAGES } from '@/i18n/language';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

/** Cada idioma com o nome nele mesmo: quem não lê português também acha o seu */
export function LanguagePicker({ className }: { className?: string }) {
  if (!HAS_LANGUAGES) return null;
  return (
    <div role="group" aria-label={t('Idioma')} className={cn('flex flex-wrap items-center gap-x-4', className)}>
      <Languages className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      {LANGUAGES.map(({ code, name }) => code === getLanguage()
        ? <span key={code} lang={code} aria-current="true" className="flex min-h-11 items-center font-semibold">{name}</span>
        : <button key={code} type="button" lang={code} onClick={() => changeLanguage(code)} className="min-h-11 font-medium text-primary underline underline-offset-4">{name}</button>)}
    </div>
  );
}
