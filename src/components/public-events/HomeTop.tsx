import type { ReactNode, RefObject } from 'react';
import torch from '@/assets/brand/torch.webp';
import torchWide from '@/assets/brand/torch-wide.webp';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PAGE_WIDTH } from './pageWidth';
import { t } from '@/i18n/t';

const LANES =
  'shadow-[0_0_0_2px_#fff,0_0_0_6px_theme(colors.olimpics.orange.primary),0_0_0_8px_#fff,0_0_0_12px_theme(colors.olimpics.orange.primary),0_0_0_14px_#fff,0_0_0_18px_theme(colors.olimpics.orange.primary)] lg:shadow-[0_0_0_3px_#fff,0_0_0_9px_theme(colors.olimpics.orange.primary),0_0_0_12px_#fff,0_0_0_18px_theme(colors.olimpics.orange.primary),0_0_0_21px_#fff,0_0_0_27px_theme(colors.olimpics.orange.primary),0_0_0_30px_#fff]';
/** Dentro da pista: a mesma curva para o gramado e para a ilustração */
const FIELD = 'bottom-[18px] top-0 lg:bottom-[27px] xl:right-10 xl:rounded-br-[var(--curve)]';

interface TrackFieldProps {
  art?: ReactNode;
  /** Faixa baixa: a curva é mais fechada, para não cortar quem está na ilustração */
  isBand?: boolean;
  className?: string;
  children: ReactNode;
}

/** O gramado com a pista em volta: três raias por baixo e, na tela larga, a curva à direita, como vistas de cima */
export const TrackField = ({ art, isBand, className, children }: TrackFieldProps) => (
  <section className={cn('relative flex flex-col overflow-hidden bg-olimpics-green-deep pb-[18px] text-white lg:pb-[27px]', isBand ? '[--curve:8rem]' : '[--curve:15rem]')}>
    <div aria-hidden className={cn('absolute inset-x-0', FIELD, LANES)} />
    {art}
    <div className={cn(PAGE_WIDTH, 'relative', className)}>{children}</div>
  </section>
);

interface TorchArtProps {
  className: string;
  /** Em que telas o espaço pede o desenho em pé: no deitado, as duas pessoas ficariam cortadas */
  tallWhen?: string;
  loading?: 'lazy';
}

/** A ilustração da escola. A mulher e o homem aparecem inteiros, com o mesmo destaque, em toda largura. */
export const TorchArt = ({ className, tallWhen, loading }: TorchArtProps) => (
  <picture className={cn('block shrink-0 overflow-hidden', FIELD, className)}>
    {tallWhen && <source media={tallWhen} srcSet={torch} />}
    <img
      src={torchWide}
      alt={t('Uma mulher e um homem correm segurando juntos a mesma tocha')}
      width={900}
      height={668}
      loading={loading}
      className="h-full w-full object-cover object-[50%_45%]"
    />
  </picture>
);

interface HomeCoverProps {
  /** Recebe o foco quando a sede muda: é o que mudou na página */
  titleRef: RefObject<HTMLHeadingElement>;
  title: string;
  text: string;
  children: ReactNode;
}

/** Capa para quem ainda não disse qual é a sede. No celular deitado, cabe na altura da tela. */
export const HomeCover = ({ titleRef, title, text, children }: HomeCoverProps) => (
  <TrackField
    art={(
      <TorchArt
        tallWhen="(min-width: 640px) and (max-width: 1119px)"
        className="aspect-[19/10] max-h-[60vh] sm:absolute sm:left-1/2 sm:right-0 sm:aspect-auto sm:max-h-none sm:[&>img]:object-[50%_29%]"
      />
    )}
    className="sm:flex sm:h-[clamp(17rem,calc(100vh-3.5rem),28rem)] sm:items-center 2xl:h-[36rem]"
  >
    <div className="pb-4 pt-4 sm:w-1/2 sm:py-0 sm:pr-8 lg:pr-10">
      <h1 ref={titleRef} tabIndex={-1} className="text-balance font-display text-[clamp(2.5rem,13.3vw,3rem)]/[0.95] font-bold outline-none lg:text-6xl/[0.92] xl:text-7xl/[0.92]">{title}</h1>
      <p className="mb-3 mt-1.5 text-balance leading-snug lg:mb-6 lg:mt-4 lg:max-w-[27rem] lg:text-lg/snug">{text}</p>
      {children}
    </div>
  </TrackField>
);

interface HomeBandProps {
  titleRef: RefObject<HTMLHeadingElement>;
  label: ReactNode;
  /** Indefinido enquanto não se sabe qual é a sede */
  title?: string;
  action?: ReactNode;
}

/** O topo de quem já tem sede: o nome dela de título e os eventos logo abaixo. No celular, a ilustração fica para o fim da página. */
export const HomeBand = ({ titleRef, label, title, action }: HomeBandProps) => (
  <TrackField
    isBand
    art={<TorchArt loading="lazy" className="hidden lg:absolute lg:right-0 lg:block lg:w-[27.5rem]" />}
    className="pb-4 pt-3 lg:flex lg:min-h-[13rem] lg:flex-col lg:justify-center lg:py-6"
  >
    <div className="lg:pr-[27rem]">
      <p className="min-h-6 text-balance leading-snug">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <h1 ref={titleRef} tabIndex={-1} className="min-w-0 break-words text-balance font-display text-[2.5rem]/[0.95] font-bold outline-none lg:text-[4rem]/[0.95]">
          {title ?? <><span className="sr-only">{t('Carregando a sede')}</span><Skeleton className="h-10 w-44 bg-white/15 lg:h-[3.75rem]" /></>}
        </h1>
        {action}
      </div>
    </div>
  </TrackField>
);
