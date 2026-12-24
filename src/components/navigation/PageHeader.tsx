import { createContext, type ReactNode, useContext, useLayoutEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { switchItemClass, switchListClass } from '@/components/ui/tabs';
import { useMediaQuery } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { FOCUS_RING, RefreshButton } from './parts';
import { TopNotice } from './TopNotice';
import type { TaskMenu } from './useTaskMenu';
import { t } from '@/i18n/t';

export interface Detail {
  /** Enquanto não chega, fica o nome da seção */
  title?: string;
  /** Sem isto, volta para a lista da seção */
  onBack?: () => void;
  isBackDisabled?: boolean;
  /** Pergunta aberta por cima: a volta leva à anterior, e não à lista */
  isStep?: boolean;
}

interface PageContextValue {
  actionsSlot: HTMLElement | null;
  /** Fim da barra do alto do celular, na tela de dentro */
  barSlot: HTMLElement | null;
  setDetail: (detail: Detail | null) => void;
}

const PageContext = createContext<PageContextValue | null>(null);
export const PageProvider = PageContext.Provider;

/** Botões da seção no alto da página, ao lado do título */
export function PageActions({ children }: { children: ReactNode }) {
  const slot = useContext(PageContext)?.actionsSlot;
  return slot ? createPortal(children, slot) : null;
}

/** Botão curto de uma tela de dentro. No celular fica na barra do alto: sempre à vista, sem tirar altura da tela. */
export function DetailActions({ children }: { children: ReactNode }) {
  const page = useContext(PageContext);
  const isWide = useMediaQuery('(min-width: 1024px)');
  const slot = isWide ? page?.actionsSlot : page?.barSlot;
  return slot ? createPortal(children, slot) : null;
}

/**
 * Tela de dentro de uma seção (uma chamada, uma modalidade): diz o nome do que está aberto e como se volta.
 * A moldura mostra os dois na barra do alto do celular e no título do computador.
 */
export function DetailHeader({ title, onBack, isBackDisabled, isStep }: Detail) {
  const setDetail = useContext(PageContext)?.setDetail;
  // A volta muda a cada letra digitada na tela: a moldura guarda uma só, que chama sempre a última
  const latestBack = useRef(onBack);
  useLayoutEffect(() => { latestBack.current = onBack; });
  const hasBack = !!onBack;

  // Chaves de propósito: no Chrome novo o scrollTo devolve uma promessa, e o React a trataria como limpeza
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);

  useLayoutEffect(() => {
    setDetail?.({ title, onBack: hasBack ? () => latestBack.current?.() : undefined, isBackDisabled, isStep });
    return () => setDetail?.(null);
  }, [setDetail, title, hasBack, isBackDisabled, isStep]);

  return null;
}

/** O que está escrito no alto da tela. `back` só existe na tela de dentro. */
export interface Heading {
  title?: string;
  /** `label`: o nome da lista, quando a volta leva a ela */
  back?: { label?: string; onClick: () => void; disabled?: boolean };
  /** Sem internet, ou com alguma coisa esperando para subir */
  status?: string;
}

export interface PageHeaderProps extends Heading {
  menu: TaskMenu;
  actionsRef: (slot: HTMLElement | null) => void;
}

/** Cabeçalho único das telas com menu. No celular o título e a volta ficam na barra do alto. */
export function PageHeader({ menu, title, back, status, actionsRef }: PageHeaderProps) {
  const { hint, notice, views = [] } = (!back && menu.current) || {};

  return (
    <header className="grid gap-x-6 sm:grid-cols-[minmax(0,1fr)_auto] lg:mb-7 lg:grid-cols-[minmax(16rem,1fr)_auto]">
      <div className={cn('max-lg:mb-5', !back && 'max-w-2xl', !notice && 'max-lg:hidden print:block')}>
        {back && (
          <button
            type="button"
            onClick={back.onClick}
            disabled={back.disabled}
            className={cn('-ml-2 mb-1 hidden min-h-[max(2.25rem,var(--tap))] items-center gap-1.5 rounded-lg px-2 font-medium text-gray-700 transition-colors hover:bg-accent disabled:opacity-50 lg:flex', FOCUS_RING)}
          >
            <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
            {back.label ?? t('Voltar')}
          </button>
        )}
        <h1 className="hidden break-words font-display text-[2.5rem] font-semibold leading-none text-olimpics-green-deep lg:block print:block">{title}</h1>
        {(notice ?? hint) && <p className="leading-snug text-gray-700 lg:mt-2">{notice ?? hint}</p>}
      </div>

      {views.length > 1 && (
        <nav aria-label={t`Partes de ${title}`} className={cn(switchListClass, 'max-lg:mb-5 sm:col-span-2 sm:justify-self-start lg:mt-4')}>
          {views.map(({ label, to, isCurrent }) => (
            <Link key={label} to={to} aria-current={isCurrent ? 'page' : undefined} className={switchItemClass}>{label}</Link>
          ))}
        </nav>
      )}

      {/* No celular vem depois da troca: ela não pode sair do lugar quando o botão aparece */}
      <div className="flex items-start gap-2 sm:col-start-2 sm:row-start-1">
        {status && <TopNotice text={status} className="hidden min-h-9 text-amber-900 lg:flex print:hidden" />}
        {menu.canRefresh && !back && <RefreshButton className="hidden text-gray-700 lg:inline-flex" />}
        <div ref={actionsRef} className="flex w-full flex-wrap gap-2 empty:hidden max-lg:mb-5 max-sm:[&>*]:w-full" />
      </div>
    </header>
  );
}
