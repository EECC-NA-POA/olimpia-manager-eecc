import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ModalityGroup, ModalityRow } from '@/components/dashboard/components/ModalityRow';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { useKeptSearch } from '@/hooks/useKeptSearch';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { describeRules } from '@/lib/rulesText';
import { matchesSearch } from '@/lib/text';
import { getSetupSearch, type SetupLinkState } from './setupLink';
import { isReady, type ModalityRules, useModalityRules } from './useModalityRules';
import { t } from '@/i18n/t';

const SEARCH_FROM = 6;

const GROUPS: { title: string; hint?: string; includes: (rules: ModalityRules) => boolean }[] = [
  { title: t('Falta responder'), hint: t('O juiz ainda não consegue dar nota.'), includes: rules => !isReady(rules) },
  { title: t('Prontas'), includes: isReady },
];

/** Todas as modalidades do evento, começando pelas que o juiz ainda não consegue usar */
export function ScoringRulesSection({ eventId }: { eventId: string }) {
  const query = useModalityRules(eventId);
  const [search, setSearch] = useKeptSearch();

  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar as regras de pontuação')}>
      {all => {
        const data = all.filter(rules => isReady(rules) || !isCancelledModality(rules.modality));
        if (data.length === 0) return <EmptyState title={t('Nenhuma modalidade neste evento')} description={t('Crie as modalidades antes, em Modalidades.')} />;
        const found = data.filter(({ name }) => matchesSearch(name, search));
        return (
          <div className="space-y-4">
            {data.length > SEARCH_FROM && <SearchInput label={t('Buscar modalidade')} value={search} onChange={setSearch} />}
            {found.length === 0 && <p className="py-8 text-center">{t('Nenhuma modalidade com este nome.')}</p>}
            {GROUPS.map(({ title, hint, includes }) => {
              const rows = found.filter(includes);
              return rows.length > 0 && (
                <ModalityGroup key={title} title={title} count={rows.length} hint={hint}>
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

function RulesRow(rules: ModalityRules) {
  const { winner, detail } = isReady(rules) ? describeRules(rules.fields) : {};
  return (
    <ModalityRow
      modality={rules.modality}
      fields={rules.fields}
      to={{ search: getSetupSearch(rules.modalityId) }}
      state={{ fromList: true } satisfies SetupLinkState}
      isCompact
      detail={detail}
    >
      {winner && <span className="block">{winner}</span>}
    </ModalityRow>
  );
}
