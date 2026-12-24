import { type ReactNode, useEffect, useRef } from 'react';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PlanEditor } from '@/hooks/usePlanEditor';
import { useClosingTap, useSingleTap } from '@/hooks/useSingleTap';
import { t } from '@/i18n/t';

/** Quantos dizer pelo nome. Os outros estão no desenho. */
const MAX_LINES = 4;
const choiceClass = 'h-auto min-h-12 whitespace-normal border-primary py-2 text-base text-primary';

interface PlanConflictProps {
  conflict: NonNullable<PlanEditor['conflict']>;
  /** Onde a pessoa ou a equipe está na montagem que aparece embaixo. Nulo para o que não é gente, como a vaga da final. */
  describe: (id: string) => ReactNode;
}

/** Duas pessoas mudaram a mesma coisa: o desenho de baixo mostra uma montagem ou a outra, e a pessoa escolhe qual fica */
export function PlanConflict({ conflict: { shown, show, changed, choose }, describe }: PlanConflictProps) {
  const ref = useRef<HTMLElement>(null);
  const tapOnce = useSingleTap();
  useClosingTap();
  useEffect(() => { ref.current?.scrollIntoView({ block: 'center' }); }, []);
  const lines = changed.map(id => ({ id, text: describe(id) })).filter(({ text }) => text);
  return (
    <section ref={ref} role="alert" className="space-y-3 rounded-xl border-2 border-olimpics-orange-strong bg-amber-50 p-4">
      <h2 className="flex gap-2 text-lg font-bold leading-6"><Users className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />{t('Outra pessoa também mudou esta prova')}</h2>
      <p>{t('A sua mudança ainda não foi salva, e as duas não cabem juntas. Veja cada uma e escolha qual fica. A outra deixa de valer.')}</p>
      <Tabs value={shown} onValueChange={side => show(side as typeof shown)}>
        <TabsList className="w-full sm:grid" aria-label={t('Qual montagem ver')}>
          <TabsTrigger value="theirs" className="sm:px-1.5">{t('Ver a do sistema')}</TabsTrigger>
          <TabsTrigger value="mine" className="sm:px-1.5">{t('Ver a minha')}</TabsTrigger>
        </TabsList>
      </Tabs>
      {lines.length > 0 && (
        <ul className="space-y-1 text-sm">
          {lines.slice(0, MAX_LINES).map(({ id, text }) => <li key={id}>{text}</li>)}
          {lines.length > MAX_LINES && <li>{t`E mais ${lines.length - MAX_LINES}, no desenho.`}</li>}
        </ul>
      )}
      {/* Iguais de propósito: a tela não sabe qual das duas está certa */}
      <div className="grid gap-2">
        <Button size="lg" variant="outline" className={choiceClass} onClick={() => tapOnce(() => choose('theirs'))}>{t('Deixar como está no sistema')}</Button>
        <Button size="lg" variant="outline" className={choiceClass} onClick={() => tapOnce(() => choose('mine'))}>{t('Usar a minha')}</Button>
      </div>
    </section>
  );
}
