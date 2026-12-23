import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, Users } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { getPlanPath } from '@/components/plan/planLinks';
import { PLANNERS } from '@/components/plan/planners';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useScoreCounts } from '@/hooks/useScoring';
import { getRulesKind, readAnswers } from '@/lib/scoringTemplates';
import { CopyRulesDialog } from './CopyRulesDialog';
import { RulesArt } from './RulesArt';
import { RulesSummary } from './RulesSummary';
import { ScoringRulesDialog } from './ScoringRulesDialog';
import { SetupForm } from './SetupForm';
import { getScoringListSearch, getSetupSearch, type SetupLinkState } from './setupLink';
import { isReady, type ModalityRules, useModalityRules } from './useModalityRules';

/** Configura a pontuação de uma modalidade com uma pergunta por tela */
export function ScoringSetup({ eventId, modalityId }: { eventId: string; modalityId: number }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const query = useModalityRules(eventId);
  const scoreCounts = useScoreCounts(eventId);
  const [isSaved, setIsSaved] = useState(false);
  const [isCustom, setIsCustom] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const linkState: SetupLinkState = { fromList: !!(state as SetupLinkState | null)?.fromList };
  // Quem abriu direto por este endereço não tem a lista antes no histórico
  const leave = () => linkState.fromList ? navigate(-1) : navigate({ search: getScoringListSearch() }, { replace: true });
  const exitButton = (
    <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={leave}>
      <ArrowLeft className="mr-2 h-4 w-4" />
      Voltar
    </Button>
  );

  return (
    <div className="mx-auto w-full max-w-lg">
      <h1 className="sr-only">Regras de pontuação</h1>
      <Card className="border-border/50 shadow-sm">
        <CardContent className="px-4 pt-3 sm:px-6">
          <QuerySection query={query} errorMessage="Não foi possível carregar as regras de pontuação">
            {data => {
              const rules = data.find(item => item.modalityId === modalityId);
              if (!rules) {
                return (
                  <>
                    {exitButton}
                    <EmptyState title="Modalidade não encontrada" description="Ela pode ter sido apagada. Volte e escolha outra." />
                  </>
                );
              }
              if (isSaved) {
                return (
                  <SetupDone
                    rules={rules}
                    others={data.filter(item => item !== rules)}
                    onNext={next => navigate({ search: getSetupSearch(next) }, { replace: true, state: linkState })}
                    onLeave={leave}
                  />
                );
              }
              return (
                <>
                  <p className="break-words border-b pb-3 text-lg font-semibold text-primary">{rules.name}</p>
                  <SetupForm
                    rules={rules}
                    others={data.filter(item => item !== rules)}
                    hasScores={(scoreCounts.data?.get(modalityId) ?? 0) > 0}
                    exitButton={exitButton}
                    onCustom={() => setIsCustom(true)}
                    onSaved={() => setIsSaved(true)}
                  />
                  {isCustom && <ScoringRulesDialog rules={rules} onClose={() => setIsCustom(false)} onSaved={() => setIsSaved(true)} />}
                </>
              );
            }}
          </QuerySection>
        </CardContent>
      </Card>
    </div>
  );
}

interface SetupDoneProps {
  rules: ModalityRules;
  others: ModalityRules[];
  onNext: (modalityId: number) => void;
  onLeave: () => void;
}

/** Já oferece a próxima que falta, para configurar todas sem voltar à lista */
function SetupDone({ rules, others, onNext, onLeave }: SetupDoneProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [isCopying, setIsCopying] = useState(false);
  useEffect(() => titleRef.current?.focus(), []);

  const answers = readAnswers(rules.modality, rules.fields);
  const kind = getRulesKind(rules.fields);
  const missing = others.filter(item => !isReady(item));
  const [next] = missing;

  return (
    <div className="space-y-5 pt-3">
      <div className="space-y-2 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
        <h2 ref={titleRef} tabIndex={-1} className="text-xl font-bold outline-none">A ficha do juiz está pronta</h2>
        <p className="break-words text-lg font-semibold">{rules.name}</p>
      </div>
      {answers && <RulesArt answers={answers} rules={rules} others={others} />}
      <div className="rounded-lg bg-primary/10 p-4"><RulesSummary fields={rules.fields} /></div>
      <p className="text-center">
        {!next ? 'Todas as modalidades já podem receber nota.' : missing.length === 1 ? 'Falta 1 modalidade.' : `Faltam ${missing.length} modalidades.`}
      </p>
      <div className="grid grid-cols-1 gap-3">
        {next && (
          <Button size="lg" className="h-auto min-h-[var(--tap-field)] whitespace-normal py-2 text-base" onClick={() => onNext(next.modalityId)}>
            Configurar {next.name}
          </Button>
        )}
        {kind && PLANNERS[kind] && (
          <Button asChild size="lg" variant="outline" className="h-auto min-h-[var(--tap-field)] whitespace-normal py-2 text-base">
            <Link to={getPlanPath(rules.modalityId)}>
              <Users className="mr-2 h-4 w-4 shrink-0" />
              Dizer quem vai em cada lugar
            </Link>
          </Button>
        )}
        {others.length > 0 && (
          <Button size="lg" variant="outline" className="h-auto min-h-[var(--tap-field)] whitespace-normal py-2 text-base" onClick={() => setIsCopying(true)}>
            <Copy className="mr-2 h-4 w-4 shrink-0" />
            Usar a mesma regra em outras
          </Button>
        )}
        <Button size="lg" variant={next ? 'ghost' : 'default'} className="text-base" onClick={onLeave}>Voltar para a lista</Button>
      </div>
      {isCopying && <CopyRulesDialog source={rules} targets={[...missing, ...others.filter(isReady)]} onClose={() => setIsCopying(false)} />}
    </div>
  );
}
