import { CircleHelp, ExternalLink, Instagram } from 'lucide-react';
import { Link } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import novaAcropoleLogo from '@/assets/brand/nova-acropole.webp';
import { LanguagePicker } from '@/components/navigation/LanguagePicker';
import { Button } from '@/components/ui/button';
import { QUESTIONS_ROUTE } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { EventVideo } from './EventVideo';
import { TorchArt } from './HomeTop';
import { PAGE_WIDTH } from './pageWidth';
import { bit, rich, t } from '@/i18n/t';

/** Uma raia por passo. A linha de saída avança de uma para a outra, como na largada em curva. */
const STEPS = [
  {
    title: t('Escolha o evento da sua sede'),
    text: t('Abra o evento e confira data, lugar e prazo.'),
    lane: 'grid-cols-[4rem_minmax(0,1fr)] lg:grid-cols-[6rem_minmax(0,1fr)]',
  },
  {
    title: t('Crie a sua conta ou entre'),
    text: t('São perguntas curtas.'),
    lane: 'grid-cols-[4.75rem_minmax(0,1fr)] lg:grid-cols-[8rem_minmax(0,1fr)]',
  },
  {
    title: t('Confirme a inscrição'),
    text: t('Diga se vai competir ou assistir e escolha as modalidades.'),
    lane: 'grid-cols-[5.5rem_minmax(0,1fr)] lg:grid-cols-[10rem_minmax(0,1fr)]',
  },
];

const CreateAccount = ({ className }: { className: string }) => (
  <Button asChild size="lg" className={cn('h-12 bg-olimpics-green-deep px-6 text-base font-semibold hover:bg-olimpics-green-deep/90', className)}>
    <Link to="/login?tab=register">{t('Criar minha conta')}</Link>
  </Button>
);

export const HowItWorks = () => (
  <section className="overflow-hidden bg-olimpics-cream">
    <div className={cn(PAGE_WIDTH, 'py-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:py-14')}>
      <div className="lg:flex lg:flex-col lg:items-start lg:justify-between">
        <h2 className="mb-4 font-display text-4xl/none font-bold text-olimpics-green-deep lg:max-w-[16rem] lg:text-[4rem]/[0.92]">{t('Como se inscrever')}</h2>
        <CreateAccount className="hidden lg:inline-flex" />
      </div>
      {/* No computador as raias saem pela direita da tela, e o texto fica na largura da página */}
      <ol className="-mx-4 lg:mx-0">
        {STEPS.map(({ title, text, lane }, index) => (
          <li key={title} className={cn('grid min-h-[5.25rem] border-b-2 border-olimpics-orange-primary first:border-t-2 lg:-mr-[50vw] lg:min-h-[5.75rem] lg:pr-[50vw]', lane)}>
            <span aria-hidden className="flex items-center justify-end border-r-2 border-olimpics-orange-primary pr-3 font-display text-[3.75rem]/none font-bold text-primary lg:pr-5 lg:text-[4.5rem]/none">{index + 1}</span>
            <div className="self-center py-2 pl-3.5 pr-4 lg:pl-6 lg:pr-0">
              <h3 className="text-lg/snug font-semibold lg:font-display lg:text-[1.625rem]/[1.1]">{title}</h3>
              <p className="text-balance leading-snug text-foreground/85">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <CreateAccount className="mt-5 w-full lg:hidden" />
    </div>
  </section>
);

/** Quem é a escola. Com a ilustração, quando o topo da página não tem espaço para ela no celular. */
export const SchoolClosing = ({ hasArt }: { hasArt: boolean }) => (
  <section className="bg-olimpics-green-deep text-white">
    {hasArt && <TorchArt loading="lazy" className="aspect-[19/10] max-h-[80vh] w-full lg:hidden" />}
    <div className={cn(PAGE_WIDTH, 'grid items-center gap-5 py-7 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-16')}>
      <div>
        <p className="mb-4 text-balance leading-snug lg:mb-6 lg:max-w-[27rem] lg:text-lg/snug">{t('A Escola do Esporte com Coração é da Nova Acrópole e faz eventos esportivos para as sedes.')}</p>
        <p className="text-balance font-display text-[2.75rem]/[0.95] font-bold lg:text-7xl/[0.92]">
          {rich`Mais rápido, mais alto, mais forte. ${<span className="text-olimpics-orange-primary">{bit`Estamos unidos!`}</span>}`}
        </p>
      </div>
      <EventVideo id="BwFoRPHYEhg" title={t('Escola do Esporte com Coração')} label={t('Ver a escola em vídeo')} />
    </div>
  </section>
);

const FOOTER_LINK = 'flex min-h-11 items-center gap-2 font-medium text-primary hover:underline';

const LINKS = [
  { label: t('Instagram da escola'), href: 'https://www.instagram.com/escola.esporte.coracao', icon: Instagram },
  { label: t('Instagram da Nova Acrópole'), href: 'https://www.instagram.com/novaacropolebrasilsul', icon: Instagram },
  { label: t('Site da Nova Acrópole'), href: 'https://www.nova-acropole.org.br', icon: ExternalLink },
];

export const SchoolFooter = () => (
  <section className="bg-white">
    <LanguagePicker className={cn(PAGE_WIDTH, 'pt-6 lg:pt-10')} />
    <div className={cn(PAGE_WIDTH, 'flex items-center justify-between gap-4 py-6 lg:py-10')}>
      <ul>
        <li><Link to={QUESTIONS_ROUTE} className={FOOTER_LINK}><CircleHelp className="h-5 w-5 shrink-0" aria-hidden />{t('Perguntas frequentes')}</Link></li>
        {LINKS.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer" className={FOOTER_LINK}>
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              {label}
            </a>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 flex-col items-center gap-3 lg:flex-row lg:gap-6">
        <img src={eeccLogo} alt={t('Escola do Esporte com Coração')} width={314} height={400} loading="lazy" className="h-[4.5rem] w-auto lg:h-24" />
        <img src={novaAcropoleLogo} alt={t('Nova Acrópole Brasil')} width={400} height={400} loading="lazy" className="h-14 w-auto lg:h-20" />
      </div>
    </div>
  </section>
);
