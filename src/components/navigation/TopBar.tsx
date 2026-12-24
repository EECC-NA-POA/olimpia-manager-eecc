import { ArrowLeft, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import type { PageHeaderProps } from './PageHeader';
import { RefreshButton, UnreadBadge } from './parts';
import { TopNotice } from './TopNotice';
import { t } from '@/i18n/t';

const ICON_BUTTON = 'relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white disabled:opacity-50';

/**
 * Alto do celular: o nome do evento rola junto com a página, o nome da tela fica sempre à vista.
 * Na tela de dentro ficam só a seta e o nome do que está aberto.
 */
export function TopBar({ menu: { eventName, canRefresh, unreadCount }, title, back, status, actionsRef }: PageHeaderProps) {
  return (
    <>
      {!back && (
        <div className="grid min-h-[1.625rem] items-end bg-olimpics-green-deep px-4 pt-2 text-[0.8125rem] leading-snug text-white sm:px-6 lg:hidden print:hidden [&>*]:col-start-1 [&>*]:row-start-1">
          {/* O nome continua ocupando o lugar: a tela não pode andar debaixo do dedo quando a internet cai */}
          <p className={cn('text-balance font-medium text-white/85', status && 'invisible')}>{eventName}</p>
          {status && <TopNotice text={status} />}
        </div>
      )}
      <header className={cn('sticky top-0 z-40 flex h-[var(--shell-top)] items-center bg-olimpics-green-deep text-white lg:hidden print:hidden', back ? 'gap-1 pl-1 pr-4 sm:pl-3 sm:pr-6' : 'pl-4 pr-1.5 sm:pl-6 sm:pr-3.5')}>
        {back && (
          <button type="button" onClick={back.onClick} disabled={back.disabled} aria-label={back.label ? t`Voltar para ${back.label}` : t('Voltar')} className={ICON_BUTTON}>
            <ArrowLeft className="h-6 w-6" />
          </button>
        )}
        <h1 className={cn('line-clamp-2 min-w-0 flex-1 break-words font-display font-semibold', back ? 'text-[clamp(1rem,5.2vw,1.25rem)]' : 'text-[clamp(1.375rem,7vw,1.75rem)]', 'leading-[1.15]')}>{title}</h1>
        {back ? (
          // No celular o botão mostra só o desenho: o nome da prova precisa do lugar
          <div ref={actionsRef} className="shrink-0 empty:hidden max-sm:[&_button]:w-11 max-sm:[&_button]:justify-start max-sm:[&_button]:overflow-hidden [&_button:hover]:bg-white/10 [&_button:hover]:text-white [&_button]:border-white/50 [&_button]:bg-transparent [&_button]:px-3 [&_button]:text-white" />
        ) : (
          <>
            {canRefresh && <RefreshButton iconOnly className="h-12 w-12 hover:bg-white/10 hover:text-white [&_svg]:size-5" />}
            <Link to="/notifications" aria-label={unreadCount > 0 ? t`Notificações: ${unreadCount} não lidas` : t('Notificações')} className={ICON_BUTTON}>
              <Bell className="h-6 w-6" />
              <UnreadBadge count={unreadCount} className="absolute right-0.5 top-0.5" />
            </Link>
          </>
        )}
      </header>
    </>
  );
}
