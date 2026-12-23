import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { matchesSearch } from '@/lib/text';
import { CreateModalityForm } from './modalities/CreateModalityForm';
import { ModalityDialog } from './modalities/ModalityDialog';
import { describeModality, describeVacancies } from './modalities/modalityQuestions';
import { isReady, type ModalityRules, useModalityRules } from './scoring-rules/useModalityRules';

export const NEW_MODALITY_PARAM = 'nova';

const SEARCH_FROM = 7;

export function EventModalitiesSection({ eventId }: { eventId: string }) {
  const query = useModalityRules(eventId);
  return (
    <QuerySection query={query} errorMessage="Não foi possível carregar as modalidades">
      {modalities => <ModalityList eventId={eventId} modalities={modalities} />}
    </QuerySection>
  );
}

function ModalityList({ eventId, modalities }: { eventId: string; modalities: ModalityRules[] }) {
  const creation = useUrlPanel(NEW_MODALITY_PARAM);
  const details = useUrlPanel('ficha');
  const [search, setSearch] = useState('');
  const openRules = modalities.find(({ modalityId }) => String(modalityId) === details.value);
  const found = modalities.filter(({ modality }) => matchesSearch(`${modality.nome} ${describeModality(modality)}`, search));
  const create = () => creation.open('1');

  // Excluída: sai também do endereço
  useEffect(() => {
    if (details.value && !openRules) details.close();
    // `details` é novo a cada desenho
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details.value, !openRules]);

  if (modalities.length === 0) {
    return (
      <EmptyState
        title="Nenhuma modalidade ainda"
        description="É o que falta para as inscrições começarem."
        action={<Button onClick={create}><Plus />Criar a primeira</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageActions><Button size="lg" onClick={create}><Plus />Nova modalidade</Button></PageActions>
      <p className="text-base"><strong>{modalities.length}</strong> {modalities.length === 1 ? 'modalidade' : 'modalidades'}</p>
      {modalities.length >= SEARCH_FROM && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
      {found.length === 0 ? (
        <EmptyState title="Nenhuma modalidade com este nome" />
      ) : (
        <RowList
          key={search}
          pageSize={20}
          label="Modalidades"
          gridClassName="max-md:flex max-md:flex-wrap md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
          rows={found}
          rowKey={({ modalityId }) => String(modalityId)}
          onPick={({ modalityId }) => details.open(String(modalityId))}
          columns={[
            {
              header: 'Modalidade',
              className: 'w-full',
              cell: ({ modality }) => (
                <>
                  {modality.nome}
                  <span className="block text-sm font-normal text-muted-foreground">{describeModality(modality)}</span>
                </>
              ),
            },
            { header: 'Vagas', cell: ({ modality }) => describeVacancies(modality), className: 'md:text-base md:text-foreground' },
            {
              header: 'Situação',
              cell: rules => (
                <span className="flex flex-wrap gap-x-3">
                  {rules.modality.status !== 'Ativa' && <span className="font-medium text-foreground">{rules.modality.status}</span>}
                  {!isReady(rules) && !isCancelledModality(rules.modality) && <span className="font-medium text-olimpics-orange-strong">Falta a pontuação</span>}
                </span>
              ),
            },
          ]}
        />
      )}
      {openRules && (
        <ModalityDialog eventId={eventId} modality={openRules.modality} hasScoring={isReady(openRules)} onClose={details.close} />
      )}
    </div>
  );
}

/** As perguntas da modalidade nova, em tela própria */
export function NewModality({ eventId }: { eventId: string }) {
  const { close } = useUrlPanel(NEW_MODALITY_PARAM);
  const [formNumber, setFormNumber] = useState(0);
  return (
    <div className="w-full max-w-[560px] rounded-xl border bg-card p-4 max-lg:mx-auto md:p-6">
      <CreateModalityForm key={formNumber} eventId={eventId} onLeave={close} onRestart={() => setFormNumber(number => number + 1)} />
    </div>
  );
}
