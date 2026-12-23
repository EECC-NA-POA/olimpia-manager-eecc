import type { ReactNode } from 'react';
import { ExternalLink, Instagram, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import novaAcropoleLogo from '@/assets/brand/nova-acropole.webp';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { EventVideo } from './EventVideo';
import { TorchArt } from './HomeTop';
import { PAGE_WIDTH } from './pageWidth';

/** Uma raia por passo. A linha de saída avança de uma para a outra, como na largada em curva. */
const STEPS = [
  {
    title: 'Escolha o evento da sua sede',
    text: 'Abra o evento e confira data, lugar e prazo.',
    lane: 'grid-cols-[4rem_minmax(0,1fr)] lg:grid-cols-[6rem_minmax(0,1fr)]',
  },
  {
    title: 'Crie a sua conta ou entre',
    text: 'São perguntas curtas.',
    lane: 'grid-cols-[4.75rem_minmax(0,1fr)] lg:grid-cols-[8rem_minmax(0,1fr)]',
  },
  {
    title: 'Confirme a inscrição',
    text: 'Diga se vai competir ou assistir e escolha as modalidades.',
    lane: 'grid-cols-[5.5rem_minmax(0,1fr)] lg:grid-cols-[10rem_minmax(0,1fr)]',
  },
];

const CreateAccount = ({ className }: { className: string }) => (
  <Button asChild size="lg" className={cn('h-12 bg-olimpics-green-deep px-6 text-base font-semibold hover:bg-olimpics-green-deep/90', className)}>
    <Link to="/login?tab=register">Criar minha conta</Link>
  </Button>
);

export const HowItWorks = () => (
  <section className="overflow-hidden bg-olimpics-cream">
    <div className={cn(PAGE_WIDTH, 'py-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:py-14')}>
      <div className="lg:flex lg:flex-col lg:items-start lg:justify-between">
        <h2 className="mb-4 font-display text-4xl/none font-bold text-olimpics-green-deep lg:max-w-[16rem] lg:text-[4rem]/[0.92]">Como se inscrever</h2>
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

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: 'Como inscrevo uma criança?',
    answer: 'Quem tem até 12 anos é inscrito por um adulto. Crie a sua conta, com os seus dados, e inscreva-se no evento. Depois, dentro do evento, toque em “Inscrever uma criança”. Se o evento não aceitar, fale com a organização.',
  },
  {
    question: 'Quanto custa?',
    answer: 'O valor muda de um evento para o outro. Ele está na página do evento ou, se não aparecer lá, depois de entrar, antes de você confirmar a inscrição.',
  },
  { question: 'Não sei qual é a minha sede', answer: 'É a sede da Nova Acrópole que você frequenta. Na dúvida, pergunte a quem convidou você.' },
  {
    question: 'Posso me inscrever no evento de outra sede?',
    answer: 'Não. Cada pessoa se inscreve pela sede que frequenta. Alguns eventos reúnem várias sedes: se a sua participa, ele aparece para você depois de entrar.',
  },
  {
    question: 'Esqueci a minha senha',
    answer: <Link to="/forgot-password" className="tap-area font-semibold text-primary underline underline-offset-4">Criar uma senha nova</Link>,
  },
];

export const HomeQuestions = () => (
  <section className={cn(PAGE_WIDTH, 'py-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-14')}>
    <h2 className="mb-2 font-display text-[2rem]/none font-bold text-olimpics-green-deep lg:text-[2.5rem]/none">Dúvidas</h2>
    <div>
      {QUESTIONS.map(({ question, answer }) => (
        <details key={question} className="group border-b border-border last:border-b-0">
          <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 text-balance py-2.5 text-[1.0625rem]/snug font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
            {question}
            <Plus className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden />
          </summary>
          <p className="max-w-prose pb-5 leading-relaxed text-foreground/85">{answer}</p>
        </details>
      ))}
    </div>
  </section>
);

/** Quem é a escola. Com a ilustração, quando o topo da página não tem espaço para ela no celular. */
export const SchoolClosing = ({ hasArt }: { hasArt: boolean }) => (
  <section className="bg-olimpics-green-deep text-white">
    {hasArt && <TorchArt loading="lazy" className="aspect-[19/10] max-h-[80vh] w-full lg:hidden" />}
    <div className={cn(PAGE_WIDTH, 'grid items-center gap-5 py-7 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-16')}>
      <div>
        <p className="mb-4 text-balance leading-snug lg:mb-6 lg:max-w-[27rem] lg:text-lg/snug">A Escola do Esporte com Coração é da Nova Acrópole e faz eventos esportivos para as sedes.</p>
        <p className="text-balance font-display text-[2.75rem]/[0.95] font-bold lg:text-7xl/[0.92]">
          Mais rápido, mais alto, mais forte. <span className="text-olimpics-orange-primary">Estamos unidos!</span>
        </p>
      </div>
      <EventVideo id="BwFoRPHYEhg" title="Escola do Esporte com Coração" label="Ver a escola em vídeo" />
    </div>
  </section>
);

const LINKS = [
  { label: 'Instagram da escola', href: 'https://www.instagram.com/escola.esporte.coracao', icon: Instagram },
  { label: 'Instagram da Nova Acrópole', href: 'https://www.instagram.com/novaacropolebrasilsul', icon: Instagram },
  { label: 'Site da Nova Acrópole', href: 'https://www.nova-acropole.org.br', icon: ExternalLink },
];

export const SchoolFooter = () => (
  <section className="bg-white">
    <div className={cn(PAGE_WIDTH, 'flex items-center justify-between gap-4 py-6 lg:py-10')}>
      <ul>
        {LINKS.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 font-medium text-primary hover:underline">
              <Icon className="h-5 w-5 shrink-0" aria-hidden />
              {label}
            </a>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 flex-col items-center gap-3 lg:flex-row lg:gap-6">
        <img src={eeccLogo} alt="Escola do Esporte com Coração" width={314} height={400} loading="lazy" className="h-[4.5rem] w-auto lg:h-24" />
        <img src={novaAcropoleLogo} alt="Nova Acrópole Brasil" width={400} height={400} loading="lazy" className="h-14 w-auto lg:h-20" />
      </div>
    </div>
  </section>
);
