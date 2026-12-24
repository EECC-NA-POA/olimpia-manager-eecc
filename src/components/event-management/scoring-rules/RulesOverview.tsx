import { Copy, ListChecks, SlidersHorizontal, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getPlanPath } from '@/components/plan/planLinks';
import { getPlanner } from '@/components/plan/planners';
import { Button } from '@/components/ui/button';
import { DoneTitle } from '@/components/ui/done-title';
import { isMassStart } from '@/lib/raceStart';
import { getModalityVenue, readAnswers } from '@/lib/scoringTemplates';
import { PlaceArt, RulesArt } from './RulesArt';
import { RulesSummary } from './RulesSummary';
import { isReady, type ModalityRules } from './useModalityRules';
import { t } from '@/i18n/t';

const ACTION = 'h-auto min-h-[var(--tap-field)] whitespace-normal py-2 text-center text-base';

interface RulesOverviewProps {
  rules: ModalityRules;
  others: ModalityRules[];
  /** Acabou de salvar: confirma e oferece a próxima que falta */
  isSaved: boolean;
  onAnswer: () => void;
  onCopy: () => void;
  onAdjust: () => void;
  onNext: (modalityId: number) => void;
  onLeave: () => void;
}

/** A modalidade pronta: o desenho, a regra em poucas linhas e o que dá para fazer com ela */
export function RulesOverview({ rules, others, isSaved, onAnswer, onCopy, onAdjust, onNext, onLeave }: RulesOverviewProps) {
  // Nulo quando as regras foram montadas campo por campo
  const answers = readAnswers(rules.modality, rules.fields);
  const venue = getModalityVenue(rules.modality, rules.fields);
  const missing = others.filter(item => !isReady(item));
  const next = isSaved ? missing[0] : undefined;
  // Todos largam juntos: lá só se vê quem corre
  const isOnlyList = isMassStart(rules);

  return (
    <div className="mx-auto max-w-lg space-y-4 lg:mx-0 lg:max-w-5xl lg:space-y-7 2xl:max-w-none">
      {isSaved && (
        <DoneTitle title={t('A ficha do juiz está pronta')}>
          <p>{!next ? t('Todas as modalidades já podem receber nota.') : missing.length === 1 ? t('Falta 1 modalidade.') : t`Faltam ${missing.length} modalidades.`}</p>
        </DoneTitle>
      )}
      <div className="grid gap-4 lg:grid-cols-[6fr_5fr] lg:items-start lg:gap-8 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        {answers ? <RulesArt answers={answers} rules={rules} others={others} isLarge />
          : venue && <PlaceArt venue={venue} modality={rules.modality} className="h-44 rounded-xl lg:h-72" />}
        <div className="space-y-4">
          <div className="rounded-lg bg-primary/10 p-4"><RulesSummary fields={rules.fields} /></div>
          <div className="grid gap-3">
            {next && <Button size="lg" className={ACTION} onClick={() => onNext(next.modalityId)}>{t`Configurar ${next.name}`}</Button>}
            {getPlanner(rules.fields) && (
              <Button asChild size="lg" variant={next || isOnlyList ? 'outline' : 'default'} className={ACTION}>
                <Link to={getPlanPath(rules.modalityId)}><Users />{isOnlyList ? t('Ver quem larga') : t('Dizer quem vai em cada lugar')}</Link>
              </Button>
            )}
            {!isSaved && <Button size="lg" variant="outline" className={ACTION} onClick={onAnswer}><ListChecks />{answers ? t('Mudar as respostas') : t('Responder as perguntas')}</Button>}
            {others.length > 0 && <Button size="lg" variant="outline" className={ACTION} onClick={onCopy}><Copy />{t('Usar a mesma regra em outras')}</Button>}
            {isSaved ? <Button size="lg" variant="ghost" className={ACTION} onClick={onLeave}>{t('Voltar para a lista')}</Button>
              : <Button size="lg" variant="ghost" className={ACTION} onClick={onAdjust}><SlidersHorizontal />{t('Ajustar campo por campo')}</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}
