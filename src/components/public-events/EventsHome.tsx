import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useEventQuery } from '@/components/auth/event-selection/useEventQuery';
import { Button } from '@/components/ui/button';
import { EVENT_SELECTION_ROUTE } from '@/constants/routes';
import { useAuth } from '@/contexts/AuthContext';
import { goBackScreens } from '@/hooks/useBackButton';
import { useChosenBranch } from '@/hooks/useChosenBranch';
import { useNeedsBranch } from '@/hooks/useNeedsBranch';
import { usePublicBranches } from '@/hooks/usePublicBranches';
import { usePublicEventBranches, usePublicEvents } from '@/hooks/usePublicEvents';
import { getStateName } from '@/lib/brazilStates';
import { getEventAction, getViewer } from '@/lib/publicEventAction';
import {
  canStillEnroll, describeEventOwner, filterByBranch, getEventBlocks, getPublicSituation, isHostedBy, keepHyphen,
  type ChosenBranch, type PublicBranch,
} from '@/lib/publicEvents';
import type { Event } from '@/lib/types/database';
import { cn } from '@/lib/utils';
import { BranchPicker } from './BranchPicker';
import { EventList, ListSkeleton } from './EventList';
import { HowItWorks, SchoolClosing, SchoolFooter } from './HomeSections';
import { HomeBand, HomeCover } from './HomeTop';
import { PAGE_WIDTH } from './pageWidth';
import { bit, rich, t } from '@/i18n/t';

const COVER_BUTTON = 'h-auto min-h-[3.25rem] w-full whitespace-normal bg-olimpics-orange-primary py-2 text-center text-lg font-semibold text-foreground hover:bg-olimpics-orange-primary/90 sm:w-auto lg:min-h-14';
const BAND_BUTTON = 'h-11 shrink-0 border-white/60 bg-transparent px-4 text-base font-semibold text-white hover:bg-white/10 hover:text-white';
const LIST_BUTTON = 'h-auto min-h-12 whitespace-normal border-primary py-2 text-center text-base font-semibold text-primary';

/** Quanto a lista espera pelas sedes e pela situação da pessoa, para já abrir certa. Depois disso mostra o que tem. */
const COMPLETE_WAIT_MS = 2_500;
/** Sem saber qual é a sede de quem entrou, apareceriam os eventos das outras: vale esperar mais */
const OWN_BRANCH_WAIT_MS = 8_000;
/** Quem entrou vê os eventos da própria sede. Os outros ficam no endereço: o "voltar" do celular desfaz. */
const ELSEWHERE_PARAM = 'outras';

/** O que a pessoa pode fazer para a lista ficar completa */
const ListNotice = ({ text, children }: { text: string; children: ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border pb-4 lg:mb-10 lg:justify-start lg:gap-8 lg:pb-6">
    <p className="flex-[1_1_12rem] leading-snug lg:flex-none">{text}</p>
    {children}
  </div>
);

/** Página principal: os eventos, com a escolha da sede. Também em /events, para quem já entrou. */
export function EventsHome() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const eventsQuery = usePublicEvents();
  const branchesQuery = usePublicBranches();
  const linksQuery = usePublicEventBranches((eventsQuery.data ?? []).map(({ id }) => id));
  const personalQuery = useEventQuery(user?.id);
  const { data: needsBranch = false, isLoading: isCheckingBranch } = useNeedsBranch(user);
  const { branch: chosen, isGone, choose } = useChosenBranch(branchesQuery.data);

  const [isPicking, setIsPicking] = useState(false);
  const [hasWaited, setHasWaited] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const branches = branchesQuery.data ?? [];
  const links = linksQuery.data ?? null;
  const personal = new Map((personalQuery.data ?? []).map(event => [event.id, event]));
  const ownBranchId = user && (personalQuery.data?.[0]?.userBranchId ?? user.filial_id);
  const isBranchUnknown = !!user && !ownBranchId && !needsBranch;
  const maxWait = isBranchUnknown ? OWN_BRANCH_WAIT_MS : COMPLETE_WAIT_MS;

  const hasEvents = eventsQuery.isSuccess;
  useEffect(() => {
    if (!hasEvents) return;
    const timer = setTimeout(() => setHasWaited(true), maxWait);
    return () => clearTimeout(timer);
  }, [hasEvents, maxWait]);

  // A sede de quem entrou é a do cadastro
  const branch: ChosenBranch | null = !user ? chosen : ownBranchId ? branches.find(({ id }) => id === ownBranchId) ?? { id: ownBranchId } : null;

  const hasFailed = eventsQuery.isLoadingError;
  const isIncomplete = linksQuery.isLoading || branchesQuery.isLoading || (!!user && (personalQuery.isLoading || isCheckingBranch));
  // Os eventos da sede saem dos vínculos de cada evento ou, sem eles, do nome e do estado da sede
  const isUnfiltered = !!branch && !personalQuery.data && (linksQuery.isLoading || (!links && !branch.nome && branchesQuery.isLoading));
  const isLoading = !hasFailed && (eventsQuery.isLoading || (isIncomplete && !hasWaited) || isUnfiltered);

  const all = getEventBlocks(eventsQuery.data ?? []).flatMap(({ events }) => events);
  const registered = all.filter(({ id }) => personal.get(id)?.isRegistered);
  // Quem trabalha no evento também acha ele aqui, mesmo sendo de outra sede
  const own = !branch ? all
    : personalQuery.data ? all.filter(({ id }) => personal.get(id)?.hasBranchPermission || personal.get(id)?.isParticipant)
    : filterByBranch(all, links, branch);
  const others = user ? all.filter(event => !own.includes(event) && !registered.includes(event)) : [];
  const isElsewhere = !!user && !!branch && params.has(ELSEWHERE_PARAM);
  /** Não dá para saber de quais eventos a sede participa: a tela não afirma */
  const isUncertain = !!branch && !personalQuery.data && !links && !isLoading;

  const describeOwner = (event: Event) => {
    if (linksQuery.isLoading || branchesQuery.isLoading) return undefined;
    if (!links && branch && personal.get(event.id)?.hasBranchPermission) return t('A sua sede participa');
    return describeEventOwner(event, branches, links, isElsewhere);
  };
  const isHosted = (event: Event) => !!branch && isHostedBy(event, branch);
  const blocks = getEventBlocks(isElsewhere ? others : own.filter(event => !registered.includes(event)), {
    isOwn: isUncertain ? isHosted : undefined,
    getOwner: !branch || isElsewhere ? event => describeOwner(event) ?? '' : undefined,
  });
  const canEnroll = (event: Event) => {
    const { action } = getEventAction(getPublicSituation(event), getViewer(user, needsBranch, personal.get(event.id)));
    return action === 'sign-in' || action === 'enroll';
  };
  const countOpenEvents = (branchId: string) =>
    all.filter(event => getPublicSituation(event).canEnroll && links?.get(event.id)?.includes(branchId)).length;

  const openPicker = () => {
    openerRef.current = document.activeElement as HTMLElement;
    setIsPicking(true);
  };
  // No quadro seguinte: ao voltar no histórico, o navegador ainda põe a página na rolagem antiga
  const goToTop = () => requestAnimationFrame(() => {
    window.scrollTo(0, 0);
    titleRef.current?.focus();
  });
  const chooseBranch = (picked: PublicBranch | null) => {
    openerRef.current = null;
    setIsPicking(false);
    choose(picked, goToTop);
  };
  const openElsewhere = () => {
    setParams({ [ELSEWHERE_PARAM]: '1' }, { state: { fromList: true } });
    goToTop();
  };
  const closeElsewhere = () => {
    if (window.history.state?.usr?.fromList) return goBackScreens(1, goToTop);
    // Quem abriu direto por este endereço não tem a própria sede antes no histórico
    setParams({}, { replace: true });
    goToTop();
  };

  const isCover = !user && !branch && !isGone;

  const renderCover = () => {
    if (hasFailed) {
      return (
        <HomeCover titleRef={titleRef} title={t('Não conseguimos carregar os eventos')} text={t('Confira a internet e tente de novo.')}>
          <Button size="lg" className={COVER_BUTTON} onClick={() => eventsQuery.refetch()}>{t('Tentar novamente')}</Button>
        </HomeCover>
      );
    }
    if (hasEvents && all.length === 0) {
      return (
        <HomeCover titleRef={titleRef} title={t('Nenhum evento divulgado agora')} text={t('Já tem conta? Entre para conferir os da sua sede.')}>
          <Button asChild size="lg" className={COVER_BUTTON}><Link to="/login">{t('Entrar na minha conta')}</Link></Button>
        </HomeCover>
      );
    }
    return (
      <HomeCover titleRef={titleRef} title={t('Encontre o evento da sua sede')} text={t('Você se inscreve pela sede da Nova Acrópole que frequenta.')}>
        <Button size="lg" className={COVER_BUTTON} onClick={openPicker}>{t('Escolher a minha sede')}</Button>
      </HomeCover>
    );
  };

  const renderBand = () => {
    if (isElsewhere) {
      return (
        <HomeBand
          titleRef={titleRef}
          label={branch.nome && t`A sua sede é ${keepHyphen(branch.nome)}`}
          title={t('Eventos de outras sedes')}
          action={<Button variant="outline" className={BAND_BUTTON} onClick={closeElsewhere}>{t('Ver a minha sede')}</Button>}
        />
      );
    }
    if (!branch && !isLoading) {
      return (
        <HomeBand
          titleRef={titleRef}
          label={needsBranch ? t('Escolha a sua sede para continuar') : isBranchUnknown ? t('Não conseguimos ver qual é a sua sede') : isGone && t('A sede que você tinha escolhido saiu da lista')}
          title={t('Eventos de todas as sedes')}
          action={(needsBranch || isGone) && <Button variant="outline" className={BAND_BUTTON} onClick={needsBranch ? () => navigate(EVENT_SELECTION_ROUTE) : openPicker}>{t('Escolher')}</Button>}
        />
      );
    }
    const isUnnamed = !branch?.nome && !isLoading && !branchesQuery.isLoading;
    return (
      <HomeBand
        titleRef={titleRef}
        label={isUnnamed ? t('Não conseguimos carregar as sedes') : isUncertain ? t('Sua sede') : user ? t('Eventos da sua sede') : t('Eventos da sede')}
        title={branch?.nome ? keepHyphen(branch.nome) : isUnnamed ? t('Eventos da sua sede') : undefined}
        action={!user && <Button variant="outline" className={BAND_BUTTON} onClick={openPicker}>{t('Trocar')}</Button>}
      />
    );
  };

  const renderEmpty = () => {
    if (isElsewhere) return <p className="text-lg">{t('Nenhuma outra sede está com inscrição aberta agora.')}</p>;
    if (!branch) return <p className="text-lg">{t('Nenhuma sede está com inscrição aberta agora.')}</p>;
    const canAsk = !user && isUncertain;
    return (
      <div className="space-y-5">
        <p className="text-lg">
          {canAsk
            ? t`Não encontramos inscrição aberta em ${getStateName(branch.estado) || branch.nome || bit`sua sede`}. Entre para conferir os eventos da sua sede.`
            : t`A ${branch.nome ? bit`sede ${branch.nome}` : bit`sua sede`} não tem inscrição aberta agora.`}
        </p>
        {!user && (
          <div className="flex flex-col gap-3 sm:flex-row">
            {canAsk && <Button asChild size="lg" className="h-12 text-base"><Link to="/login">{t('Entrar')}</Link></Button>}
            <Button size="lg" variant="outline" className={LIST_BUTTON} onClick={() => chooseBranch(null)}>{t('Ver eventos de todas as sedes')}</Button>
          </div>
        )}
      </div>
    );
  };

  const renderList = () => {
    if (isLoading) return <ListSkeleton />;
    if (hasFailed) {
      return (
        <div role="alert" className="space-y-5 py-4">
          <p className="text-lg">{t('Não conseguimos carregar os eventos. Confira a internet e tente de novo.')}</p>
          <Button size="lg" className="h-14 w-full text-lg font-semibold sm:w-auto" onClick={() => eventsQuery.refetch()}>{t('Tentar novamente')}</Button>
        </div>
      );
    }
    return (
      <>
        {user && personalQuery.isLoadingError && (
          <ListNotice text={t('Não conseguimos conferir as suas inscrições.')}>
            <Button variant="outline" className={LIST_BUTTON} onClick={() => personalQuery.refetch()}>{t('Tentar novamente')}</Button>
          </ListNotice>
        )}
        {!user && isUncertain && blocks.length > 0 && (
          <ListNotice text={t`Para saber se a sua sede participa ${own.some(isHosted) ? bit`dos outros` : bit`destes`} eventos, entre na sua conta.`}>
            <Button asChild variant="outline" className={LIST_BUTTON}><Link to="/login">{t('Entrar')}</Link></Button>
          </ListNotice>
        )}
        <EventList registered={isElsewhere ? [] : registered} blocks={blocks} describeOwner={describeOwner} canEnroll={canEnroll} empty={renderEmpty()} />
        {others.length > 0 && !isElsewhere && (
          <Button variant="link" className="mt-6 h-auto min-h-12 whitespace-normal px-0 text-left text-base underline lg:mt-8" onClick={openElsewhere}>
            {t('Ver eventos de outras sedes')}
          </Button>
        )}
        {!user && (
          <p className="mt-4 border-t border-border pt-5 leading-relaxed lg:mt-7">
            {rich`Já se inscreveu? ${<Link to="/login" className="tap-area font-semibold text-primary underline underline-offset-4">{bit`Entre`}</Link>} para pagar, ver os horários e os resultados.`}
          </p>
        )}
      </>
    );
  };

  return (
    <div className="bg-white pt-14">
      {isCover ? renderCover() : renderBand()}

      {(!isCover || isLoading || all.length > 0) && (
        <section className={cn(PAGE_WIDTH, 'pb-9 pt-4 lg:pb-16 lg:pt-10')} aria-label={t('Eventos')} aria-busy={isLoading}>
          {renderList()}
        </section>
      )}

      {!isLoading && (
        <>
          {!user && all.some(event => canStillEnroll(getPublicSituation(event))) && <HowItWorks />}
          <SchoolClosing hasArt={!isCover} />
          <SchoolFooter />
        </>
      )}

      <BranchPicker
        isOpen={isPicking}
        chosen={branch}
        countOpenEvents={links ? countOpenEvents : undefined}
        onChoose={chooseBranch}
        onClose={() => setIsPicking(false)}
        onClosed={() => (openerRef.current ?? titleRef.current)?.focus()}
      />
    </div>
  );
}
