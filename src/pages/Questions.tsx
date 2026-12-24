import { type ReactNode, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PAGE_WIDTH } from '@/components/public-events/pageWidth';
import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

const SITE_TITLE = t('Olímpia Manager');

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  { question: t('Não sei qual é a minha sede'), answer: t('É a sede da Nova Acrópole que você frequenta. Na dúvida, pergunte a quem convidou você.') },
  {
    question: t('Quanto custa?'),
    answer: t('O valor muda de um evento para o outro. Ele está na página do evento ou, se não aparecer lá, depois de entrar, antes de você confirmar a inscrição.'),
  },
  {
    question: t('Posso me inscrever no evento de outra sede?'),
    answer: t('Não. Cada pessoa se inscreve pela sede que frequenta. Alguns eventos reúnem várias sedes: se a sua participa, ele aparece para você depois de entrar.'),
  },
  {
    question: t('Como inscrevo uma criança?'),
    answer: t('Quem tem até 12 anos é inscrito por um adulto. Crie a sua conta, com os seus dados, e inscreva-se no evento. Depois, dentro do evento, toque em “Inscrever uma criança”. Se o evento não aceitar, fale com a organização.'),
  },
  {
    question: t('Esqueci a minha senha'),
    answer: <Link to="/forgot-password" className="tap-area font-semibold text-primary underline underline-offset-4">{t('Criar uma senha nova')}</Link>,
  },
];

/** Aberta pelo rodapé da página inicial e pelo Menu */
export default function Questions() {
  useEffect(() => {
    document.title = t`Perguntas frequentes | ${SITE_TITLE}`;
    return () => { document.title = SITE_TITLE; };
  }, []);

  return (
    <div className="bg-white pt-14">
      <div className={cn(PAGE_WIDTH, 'pb-12 pt-6 lg:pt-12')}>
        <h1 className="mb-3 font-display text-4xl/none font-bold text-olimpics-green-deep lg:mb-6 lg:text-5xl/none">{t('Perguntas frequentes')}</h1>
        <div className="max-w-3xl">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="group border-b border-border">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 text-balance py-2.5 text-[1.0625rem]/snug font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                {question}
                <Plus className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden />
              </summary>
              <p className="max-w-prose pb-5 leading-relaxed text-foreground/85">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
