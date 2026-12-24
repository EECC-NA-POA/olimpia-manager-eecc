import type { ReactNode } from 'react';
import torch from '@/assets/brand/torch.webp';
import torchWide from '@/assets/brand/torch-wide.webp';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

interface AuthLayoutProps {
  children: ReactNode;
  /** Mostra a ilustração também no celular */
  showsArt?: boolean;
}

/** Moldura de entrar, criar conta e senha. No computador, a ilustração fica de um lado e o formulário do outro. */
export const AuthLayout = ({ children, showsArt }: AuthLayoutProps) => (
  <div className="min-h-dvh bg-white pt-14 lg:grid lg:grid-cols-2">
    <figure className={cn("lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)]", !showsArt && "hidden")}>
      <picture>
        <source media="(min-width: 1024px)" srcSet={torch} />
        <img src={torchWide} alt="" className="h-36 w-full object-cover object-[50%_60%] sm:h-56 lg:h-full lg:object-[50%_30%]" />
      </picture>
      <figcaption className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-olimpics-green-deep via-olimpics-green-deep/90 to-transparent px-10 pb-10 pt-28 text-white lg:block">
        <p className="max-w-md font-display text-3xl font-semibold leading-tight">
          {t('Ó minha alma, não aspire à vida imortal, mas esgote o campo do possível.')}
        </p>
        <p className="mt-2 text-base">{t('Píndaro, poeta dos Jogos')}</p>
      </figcaption>
    </figure>
    <div className="mx-auto w-full max-w-md px-4 py-6 lg:pt-[16dvh] [&_input]:bg-white [&_input]:text-base [&_label]:text-base">{children}</div>
  </div>
);

export const AuthTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="font-display text-[2rem] font-bold leading-tight text-foreground">{children}</h1>
);
