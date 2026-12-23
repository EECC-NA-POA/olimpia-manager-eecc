import type { ReactNode, RefObject } from 'react';
import torch from '@/assets/brand/torch.webp';
import torchWide from '@/assets/brand/torch-wide.webp';
import { cn } from '@/lib/utils';
import { PAGE_WIDTH } from './pageWidth';

const LANES =
  'shadow-[0_0_0_2px_#fff,0_0_0_6px_theme(colors.olimpics.orange.primary),0_0_0_8px_#fff,0_0_0_12px_theme(colors.olimpics.orange.primary),0_0_0_14px_#fff,0_0_0_18px_theme(colors.olimpics.orange.primary)] lg:shadow-[0_0_0_3px_#fff,0_0_0_9px_theme(colors.olimpics.orange.primary),0_0_0_12px_#fff,0_0_0_18px_theme(colors.olimpics.orange.primary),0_0_0_21px_#fff,0_0_0_27px_theme(colors.olimpics.orange.primary),0_0_0_30px_#fff]';
/** Dentro da pista: a mesma curva para o gramado e para a ilustração */
const FIELD = 'bottom-[18px] top-0 lg:bottom-[27px] xl:right-10 xl:rounded-br-[15rem]';

/** O gramado com a pista em volta: três raias por baixo e, na tela larga, a curva à direita, como vistas de cima */
export const TrackField = ({ art, className, children }: { art?: ReactNode; className?: string; children: ReactNode }) => (
  <section className="relative overflow-hidden bg-olimpics-green-deep pb-[18px] text-white lg:pb-[27px]">
    <div aria-hidden className={cn('absolute inset-x-0', FIELD, LANES)} />
    {art}
    <div className={cn(PAGE_WIDTH, 'relative', className)}>{children}</div>
  </section>
);

interface TorchArtProps {
  className: string;
  /** Até que largura de tela o espaço pede o desenho em pé: no deitado, as duas pessoas ficariam cortadas */
  tallUntil?: number;
}

/** A ilustração da escola: solta no celular; no computador, a metade direita do gramado */
export const TorchArt = ({ className, tallUntil = 899 }: TorchArtProps) => (
  <picture className={cn('block overflow-hidden md:absolute md:left-1/2 md:right-0 md:aspect-auto', FIELD, className)}>
    <source media={`(min-width: 768px) and (max-width: ${tallUntil}px)`} srcSet={torch} />
    <img
      src={torchWide}
      alt="Uma mulher e um homem correm segurando juntos a mesma tocha"
      width={900}
      height={668}
      className="h-full w-full object-cover md:max-2xl:object-[50%_32%]"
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

/** Capa para quem ainda não disse qual é a sede */
export const HomeCover = ({ titleRef, title, text, children }: HomeCoverProps) => (
  <TrackField art={<TorchArt className="aspect-[19/10]" />} className="md:flex md:h-[28rem] md:items-center 2xl:h-[36rem]">
    <div className="pb-4 pt-4 md:w-1/2 md:py-0 md:pr-10">
      <h1 ref={titleRef} tabIndex={-1} className="text-balance font-display text-[clamp(2.5rem,13.3vw,3rem)]/[0.95] font-bold outline-none lg:text-6xl/[0.92] xl:text-7xl/[0.92]">{title}</h1>
      <p className="mb-3 mt-1.5 leading-snug lg:mb-6 lg:mt-4 lg:max-w-[27rem] lg:text-lg/snug">{text}</p>
      {children}
    </div>
  </TrackField>
);

interface HomeBandProps {
  titleRef?: RefObject<HTMLHeadingElement>;
  label: ReactNode;
  title: string;
  action?: ReactNode;
}

/** O topo depois da escolha: sem a ilustração, com a sede de título e os eventos logo abaixo */
export const HomeBand = ({ titleRef, label, title, action }: HomeBandProps) => (
  <TrackField className="pb-4 pt-3 lg:pb-7 lg:pt-5">
    <div className="flex min-h-11 items-center justify-between gap-4 lg:justify-start">
      <p className="min-w-0 leading-snug">{label}</p>
      {action}
    </div>
    <h1 ref={titleRef} tabIndex={-1} className="mt-1.5 break-words text-balance font-display text-[2.5rem]/[0.95] font-bold outline-none lg:max-w-4xl lg:text-[4rem]/[0.95]">{title}</h1>
  </TrackField>
);
