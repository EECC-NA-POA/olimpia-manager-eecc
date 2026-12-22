import { ExternalLink, Instagram } from 'lucide-react';
import { Link } from 'react-router-dom';
import eeccLogo from '@/assets/brand/eecc.webp';
import novaAcropoleLogo from '@/assets/brand/nova-acropole.webp';
import { Button } from '@/components/ui/button';

const STEPS = [
  { title: 'Escolha o evento da sua sede', text: 'Toque em “Ver evento” para conferir data, local e valor.' },
  { title: 'Crie a sua conta ou entre', text: 'São perguntas curtas, pelo celular mesmo.' },
  { title: 'Confirme a inscrição', text: 'Diga se vai competir ou assistir e, se for competir, escolha as modalidades.' },
];

export const HowItWorks = () => (
  <section className="bg-olimpics-green-deep text-white">
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h2 className="mb-8 font-display text-4xl font-bold leading-none">Como se inscrever</h2>
      <ol className="grid gap-8 md:grid-cols-3">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="flex gap-4 md:block">
            <span className="w-8 shrink-0 font-display text-6xl font-bold leading-[0.8] text-olimpics-orange-primary md:mb-4 md:block" aria-hidden>{index + 1}</span>
            <div className="space-y-1">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-base text-white/90">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 border-t border-white/25 pt-6 text-base">Depois de entrar, você vê só os eventos da sua sede.</p>
      <Button asChild size="lg" className="mt-5 w-full bg-olimpics-orange-primary text-base font-semibold text-foreground hover:bg-olimpics-orange-primary/90 sm:w-auto">
        <Link to="/login?tab=register">Criar minha conta</Link>
      </Button>
    </div>
  </section>
);

const QUESTIONS = [
  { question: 'Não sei qual é a minha sede', answer: 'É a sede da Nova Acrópole que você frequenta. Na dúvida, pergunte a quem convidou você.' },
  {
    question: 'Posso me inscrever no evento de outra sede?',
    answer: 'Não. Cada pessoa se inscreve pela própria sede. Alguns eventos reúnem várias sedes: se a sua participa, ele aparece para você depois de entrar.',
  },
  { question: 'Esqueci a minha senha', answer: 'Toque em “Entrar” e depois em “Esqueceu sua senha?”.' },
];

export const HomeQuestions = () => (
  <section className="mx-auto max-w-4xl px-4 py-12">
    <h2 className="mb-4 font-display text-4xl font-bold leading-none text-olimpics-green-deep">Dúvidas</h2>
    {QUESTIONS.map(({ question, answer }) => (
      <details key={question} className="group border-b border-border">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3 text-lg font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
          {question}
          <span className="shrink-0 text-2xl font-normal text-primary transition-transform group-open:rotate-45" aria-hidden>+</span>
        </summary>
        <p className="max-w-prose pb-5 text-base leading-relaxed text-foreground/85">{answer}</p>
      </details>
    ))}
  </section>
);

const LINKS = [
  { label: 'Escola do Esporte com Coração', href: 'https://www.instagram.com/escola.esporte.coracao', icon: Instagram },
  { label: 'Nova Acrópole Brasil Sul', href: 'https://www.instagram.com/novaacropolebrasilsul', icon: Instagram },
  { label: 'Site da Nova Acrópole', href: 'https://www.nova-acropole.org.br', icon: ExternalLink },
];

export const SchoolFooter = () => (
  <section className="border-t border-border bg-white">
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-6">
        <img src={eeccLogo} alt="Escola do Esporte com Coração" width={314} height={400} loading="lazy" className="h-28 w-auto" />
        <img src={novaAcropoleLogo} alt="Nova Acrópole Brasil" width={400} height={400} loading="lazy" className="h-24 w-auto" />
      </div>
      <ul>
        {LINKS.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 text-base font-medium text-primary hover:underline">
              <Icon className="h-5 w-5 shrink-0" />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
