import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { goBackScreens } from '@/hooks/useBackButton';
import { useJudgeCounts } from '@/hooks/useScoring';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { CopyRulesDialog } from './CopyRulesDialog';
import { RulesOverview } from './RulesOverview';
import { ScoringRulesDialog } from './ScoringRulesDialog';
import { SetupForm } from './SetupForm';
import { getScoringListSearch, getSetupSearch, type SetupLinkState } from './setupLink';
import { isReady, useModalityRules } from './useModalityRules';
import { t } from '@/i18n/t';

/** Uma modalidade das regras de pontuação: as perguntas, uma por tela, ou o resumo de quem já respondeu */
export function ScoringSetup({ eventId, modalityId }: { eventId: string; modalityId: number }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const query = useModalityRules(eventId);
  const judgeCounts = useJudgeCounts(eventId);
  const questions = useUrlPanel('mudar');
  const dialog = useUrlPanel('acao');
  const [isSaved, setIsSaved] = useState(false);
  /** Mudança por salvar no ajuste: o voltar do celular tira a janela do endereço, mas ela fica para perguntar */
  const [isUnsaved, setIsUnsaved] = useState(false);

  const linkState: SetupLinkState = { fromList: !!(state as SetupLinkState | null)?.fromList };
  /** Quantas perguntas há antes desta no histórico */
  const depth: number = state?.formDepth ?? 0;
  // Quem abriu direto por este endereço não tem a lista antes no histórico
  const leave = () => linkState.fromList ? goBackScreens(1 + depth) : navigate({ search: getScoringListSearch() }, { replace: true });

  // Depois de salvar, as perguntas saem do histórico: o "voltar" do celular não cai nelas de novo
  useEffect(() => {
    if (!isSaved || dialog.value) return;
    if (depth > 0) goBackScreens(depth);
    else if (questions.value) questions.close();
    // O navegador devolve a rolagem de antes no quadro seguinte à volta: a tela só sobe depois dele
    else requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, 0)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSaved, dialog.value, depth, questions.value]);

  return (
    <>
      <DetailHeader
        title={query.data?.find(item => item.modalityId === modalityId)?.name}
        onBack={depth > 0 ? () => navigate(-1) : questions.value ? questions.close : leave}
        isStep={depth > 0 || !!questions.value}
      />
      <QuerySection query={query} errorMessage={t('Não foi possível carregar as regras de pontuação')}>
        {data => {
          const rules = data.find(item => item.modalityId === modalityId);
          if (!rules) {
            return <EmptyState title={t('Modalidade não encontrada')} description={t('Ela pode ter sido apagada. Volte e escolha outra.')} />;
          }
          const others = data.filter(item => item !== rules);
          const isAsking = !isSaved && (!isReady(rules) || !!questions.value);
          return (
            <>
              {isAsking ? (
                <Card className="w-full max-w-lg border-border/50 shadow-sm max-lg:mx-auto">
                  <CardContent className="px-4 pt-3 sm:px-6">
                    <SetupForm
                      rules={rules}
                      others={others}
                      judgeCount={judgeCounts.data?.get(modalityId) ?? 0}
                      onCustom={() => dialog.open('ajustar')}
                      onSaved={() => setIsSaved(true)}
                    />
                  </CardContent>
                </Card>
              ) : (
                <RulesOverview
                  rules={rules}
                  others={others}
                  isSaved={isSaved}
                  onAnswer={() => questions.open('1')}
                  onCopy={() => dialog.open('copiar')}
                  onAdjust={() => dialog.open('ajustar')}
                  onNext={next => navigate({ search: getSetupSearch(next) }, { replace: true, state: linkState })}
                  onLeave={leave}
                />
              )}
              {(dialog.value === 'ajustar' || isUnsaved) && (
                <ScoringRulesDialog
                  rules={rules}
                  isGone={!dialog.value}
                  onUnsaved={setIsUnsaved}
                  onStay={() => dialog.open('ajustar')}
                  onClose={() => { setIsUnsaved(false); if (dialog.value) dialog.close(); }}
                  onSaved={() => { setIsSaved(true); dialog.close(); }}
                />
              )}
              {dialog.value === 'copiar' && isReady(rules) && (
                <CopyRulesDialog source={rules} targets={[...others].sort((a, b) => Number(isReady(a)) - Number(isReady(b)))} onClose={dialog.close} />
              )}
            </>
          );
        }}
      </QuerySection>
    </>
  );
}
