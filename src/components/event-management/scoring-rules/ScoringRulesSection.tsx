import { useState } from 'react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ModalityGroup, ModalityRow } from '@/components/dashboard/components/ModalityRow';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { describeRules } from '@/lib/rulesText';
import { matchesSearch } from '@/lib/text';
import { getSetupSearch, type SetupLinkState } from './setupLink';
import { isReady, type ModalityRules, useModalityRules } from './useModalityRules';

const SEARCH_FROM = 6;

const GROUPS: { title: string; includes: (rules: ModalityRules) => boolean }[] = [
  { title: 'Falta responder', includes: rules => !isReady(rules) },
  { title: 'Prontas', includes: isReady },
];

/** Todas as modalidades do evento, começando pelas que o juiz ainda não consegue usar */
export function ScoringRulesSection({ eventId }: { eventId: string }) {
  const query = useModalityRules(eventId);
  const [search, setSearch] = useState('');

  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar as regras de pontuação">
      {data => {
        if (data.length === 0) return <EmptyState title="Nenhuma modalidade neste evento" description="Crie as modalidades antes, em Modalidades." />;
        const found = data.filter(({ name }) => matchesSearch(name, search));
        return (
          <div className="space-y-4">
            {data.length > SEARCH_FROM && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
            {found.length === 0 && <p className="py-8 text-center">Nenhuma modalidade com este nome.</p>}
            {GROUPS.map(({ title, includes }) => {
              const rows = found.filter(includes);
              return rows.length > 0 && (
                <ModalityGroup key={title} title={title} count={rows.length}>
                  {rows.map(rules => <RulesRow key={rules.modalityId} {...rules} />)}
                </ModalityGroup>
              );
            })}
          </div>
        );
      }}
    </QuerySection>
  );
}

const RulesRow = (rules: ModalityRules) => (
  <ModalityRow
    modality={rules.modality}
    fields={rules.fields}
    to={{ search: getSetupSearch(rules.modalityId) }}
    state={{ fromList: true } satisfies SetupLinkState}
    isCompact
  >
    {isReady(rules) ? describeRules(rules.fields) : <span className="font-medium text-olimpics-orange-strong">O juiz ainda não consegue dar nota</span>}
  </ModalityRow>
);
