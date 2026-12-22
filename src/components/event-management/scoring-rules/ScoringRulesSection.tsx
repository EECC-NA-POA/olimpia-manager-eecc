import { useState } from 'react';
import { Copy, Settings } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { ResponsiveTable } from '@/components/ui/responsive-table';
import { getModalityLabel, useEventModalities } from '@/hooks/useEventModalities';
import { useScoringModels } from '@/hooks/useScoringModels';
import type { ScoringModelConfig } from '@/lib/api/scoringModels';
import { getScoringFields } from '@/lib/scoring';
import { type ModelForm, toForm } from '@/lib/scoringModelForm';
import { matchesSearch } from '@/lib/text';
import { CopyRulesDialog } from './CopyRulesDialog';
import { ScoringRulesDialog } from './ScoringRulesDialog';

export interface ModalityRules extends ScoringModelConfig {
  name: string;
}

export const isReady = ({ fields }: ScoringModelConfig) => getScoringFields(fields).length > 0;

const getWinnerText = ({ resultType, lowerWins }: ModelForm) =>
  resultType === 'tempo' ? 'Tempo, o menor ganha'
    : resultType === 'distancia' ? 'Distância, a maior ganha'
    : `Pontos, ${lowerWins ? 'o menor' : 'o maior'} ganha`;

const getHeatsText = ({ usesHeats, lanes, allowsFinal }: ModelForm) =>
  usesHeats && ['Em baterias', lanes && `até ${lanes} raias`, allowsFinal && 'com final'].filter(Boolean).join(', ');

function RulesSummary({ rules }: { rules: ModalityRules }) {
  if (!isReady(rules)) return <span className="font-medium text-amber-800">Falta configurar. O juiz ainda não consegue dar nota.</span>;
  const form = toForm(rules.fields);
  const heats = getHeatsText(form);
  return (
    <span className="block space-y-1">
      <span className="block font-medium">{getWinnerText(form)}</span>
      {heats && <span className="block text-sm text-muted-foreground">{heats}</span>}
      <span className="block break-words text-sm text-muted-foreground">O juiz preenche: {form.fields.map(({ label }) => label).join(', ')}</span>
    </span>
  );
}

export function ScoringRulesSection({ eventId }: { eventId: string }) {
  const modalities = useEventModalities(eventId);
  const models = useScoringModels(eventId);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ModalityRules | null>(null);
  const [copying, setCopying] = useState<ModalityRules | null>(null);

  const query = {
    data: modalities.data && models.data && modalities.data.map((modality): ModalityRules => ({
      modelId: null, modalityId: modality.id, fields: [], ...models.data.get(modality.id), name: getModalityLabel(modality),
    })),
    isError: modalities.isError || models.isError,
    refetch: () => { modalities.refetch(); models.refetch(); },
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-olimpics-text md:text-2xl">Regras de pontuação</h2>
        <p className="text-muted-foreground">O que o juiz preenche em cada modalidade e quem ganha.</p>
      </div>

      <QuerySection query={query} errorMessage="Não foi possível carregar as regras de pontuação">
        {data => {
          if (data.length === 0) return <EmptyState title="Nenhuma modalidade neste evento" description="Crie as modalidades antes, em Regras de Modalidades." />;
          const found = data.filter(({ name }) => matchesSearch(name, search));
          return (
            <div className="space-y-4">
              <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />
              {found.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">Nenhuma modalidade com este nome.</p>
              ) : (
                <ResponsiveTable
                  rows={found}
                  rowKey={({ modalityId }) => String(modalityId)}
                  columns={[
                    { header: 'Modalidade', isTitle: true, cell: ({ name }) => <span className="font-medium">{name}</span> },
                    { header: 'Regras', stacked: true, cell: rules => <RulesSummary rules={rules} /> },
                    {
                      header: 'Ações',
                      stacked: true,
                      cell: rules => (
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" aria-label={`Configurar ${rules.name}`} onClick={() => setEditing(rules)}>
                            <Settings className="mr-2 h-4 w-4" />
                            Configurar
                          </Button>
                          {isReady(rules) && data.length > 1 && (
                            <Button variant="outline" aria-label={`Copiar as regras de ${rules.name} para outra modalidade`} onClick={() => setCopying(rules)}>
                              <Copy className="mr-2 h-4 w-4" />
                              Copiar para outra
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
                  targets={data.filter(({ modalityId }) => modalityId !== copying.modalityId)}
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
