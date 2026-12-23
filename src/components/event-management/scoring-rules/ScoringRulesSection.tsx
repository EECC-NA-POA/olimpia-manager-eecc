import { useState } from 'react';
import { Copy, ListChecks, SlidersHorizontal, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { getPlanPath } from '@/components/plan/planLinks';
import { PLANNERS } from '@/components/plan/planners';
import { Button } from '@/components/ui/button';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { ModalityMini } from '@/components/venue/ModalityMini';
import { getRulesKind } from '@/lib/scoringTemplates';
import { matchesSearch } from '@/lib/text';
import { CopyRulesDialog } from './CopyRulesDialog';
import { RulesSummary } from './RulesSummary';
import { ScoringRulesDialog } from './ScoringRulesDialog';
import { getSetupSearch, type SetupLinkState } from './setupLink';
import { isReady, type ModalityRules, useModalityRules } from './useModalityRules';

const SEARCH_FROM = 6;

const getProgressText = (missing: number, total: number) =>
  missing === 0 ? 'Todas as modalidades já podem receber nota.'
    : `${missing === 1 ? 'Falta 1' : `Faltam ${missing}`} de ${total} ${total === 1 ? 'modalidade' : 'modalidades'}.`;

export function ScoringRulesSection({ eventId }: { eventId: string }) {
  const query = useModalityRules(eventId);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ModalityRules | null>(null);
  const [copying, setCopying] = useState<ModalityRules | null>(null);

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Regras de pontuação</h2>
        <p className="text-muted-foreground">Escolha a modalidade e responda poucas perguntas. A ficha do juiz fica pronta.</p>
      </div>

      <QuerySection query={query} errorMessage="Não foi possível carregar as regras de pontuação">
        {data => {
          if (data.length === 0) return <EmptyState title="Nenhuma modalidade neste evento" description="Crie as modalidades antes, em Regras de Modalidades." />;
          // Quem falta vem primeiro
          const sorted = [...data].sort((a, b) => Number(isReady(a)) - Number(isReady(b)));
          const found = sorted.filter(({ name }) => matchesSearch(name, search));
          return (
            <div className="space-y-4">
              <p className="font-medium">{getProgressText(data.filter(rules => !isReady(rules)).length, data.length)}</p>
              {data.length > SEARCH_FROM && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
              {found.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">Nenhuma modalidade com este nome.</p>
              ) : (
                <ResponsiveTable
                  rows={found}
                  rowKey={({ modalityId }) => String(modalityId)}
                  columns={[
                    {
                      header: 'Modalidade',
                      isTitle: true,
                      cell: ({ name, modality, fields }) => (
                        <span className="flex items-center gap-3">
                          <ModalityMini modality={modality} fields={fields} />
                          <span className="font-medium">{name}</span>
                        </span>
                      ),
                    },
                    {
                      header: 'Regras',
                      stacked: true,
                      cell: rules => isReady(rules)
                        ? <RulesSummary fields={rules.fields} />
                        : <span className="font-medium text-amber-800">Falta configurar. O juiz ainda não consegue dar nota.</span>,
                    },
                    {
                      header: 'Ações',
                      stacked: true,
                      cell: rules => (
                        <div className="flex flex-wrap gap-2">
                          <Button asChild variant={isReady(rules) ? 'outline' : 'default'}>
                            <Link
                              to={{ search: getSetupSearch(rules.modalityId) }}
                              state={{ fromList: true } satisfies SetupLinkState}
                              aria-label={`${isReady(rules) ? 'Mudar' : 'Configurar'} ${rules.name}`}>
                              <ListChecks className="mr-2 h-4 w-4" />
                              {isReady(rules) ? 'Mudar' : 'Configurar'}
                            </Link>
                          </Button>
                          {PLANNERS[getRulesKind(rules.fields)!] && (
                            <Button asChild variant="outline">
                              <Link to={getPlanPath(rules.modalityId)} aria-label={`Montar ${rules.name}`}>
                                <Users className="mr-2 h-4 w-4" />
                                Montar
                              </Link>
                            </Button>
                          )}
                          {isReady(rules) && data.length > 1 && (
                            <Button variant="outline" aria-label={`Copiar as regras de ${rules.name} para outras modalidades`} onClick={() => setCopying(rules)}>
                              <Copy className="mr-2 h-4 w-4" />
                              Copiar
                            </Button>
                          )}
                          {isReady(rules) && (
                            <Button variant="ghost" aria-label={`Ajustar os campos de ${rules.name}`} onClick={() => setEditing(rules)}>
                              <SlidersHorizontal className="mr-2 h-4 w-4" />
                              Ajustar campos
                            </Button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              )}
              {editing && <ScoringRulesDialog rules={editing} onClose={() => setEditing(null)} />}
              {copying && (
                <CopyRulesDialog
                  source={copying}
                  targets={sorted.filter(({ modalityId }) => modalityId !== copying.modalityId)}
                  onClose={() => setCopying(null)}
                />
              )}
            </div>
          );
        }}
      </QuerySection>
    </div>
  );
}
