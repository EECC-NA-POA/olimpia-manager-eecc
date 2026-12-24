import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { ErrorState } from '@/components/dashboard/components/ErrorState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PageActions } from '@/components/navigation/PageHeader';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { type EventModality, useEventModalities } from '@/hooks/useEventModalities';
import { useScoringModels } from '@/hooks/useScoringModels';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { isRefusal } from '@/lib/api/actionErrors';
import { isCancelledModality } from '@/lib/modalityEligibility';
import { matchesSearch } from '@/lib/text';
import { CreateModalityForm } from './modalities/CreateModalityForm';
import { ModalityDialog } from './modalities/ModalityDialog';
import { describeModality, describeVacancies } from './modalities/modalityQuestions';
import { isReady } from './scoring-rules/useModalityRules';
import { bit, rich, t, tSaved } from '@/i18n/t';

export const NEW_MODALITY_PARAM = 'nova';

const SEARCH_FROM = 7;

export function EventModalitiesSection({ eventId }: { eventId: string }) {
  const query = useEventModalities(eventId);
  return (
    <QuerySection query={query} errorMessage={t('Não foi possível carregar as modalidades')}>
      {modalities => <ModalityList eventId={eventId} modalities={modalities} />}
    </QuerySection>
  );
}

function ModalityList({ eventId, modalities }: { eventId: string; modalities: EventModality[] }) {
  // As regras só completam a linha: recusadas pelo banco, a lista abre do mesmo jeito
  const { data: models, isPaused, error, refetch } = useScoringModels(eventId);
  const isUnchecked = !models && (isPaused || (!!error && !isRefusal(error)));
  const hasScoring = ({ id }: EventModality) => !models || (models.has(id) && isReady(models.get(id)!));
  const creation = useUrlPanel(NEW_MODALITY_PARAM);
  const details = useUrlPanel('ficha');
  const [search, setSearch] = useState('');
  const opened = modalities.find(({ id }) => String(id) === details.value);
  const found = modalities.filter(modality => matchesSearch(`${modality.nome} ${describeModality(modality)}`, search));
  const create = () => creation.open('1');

  // Excluída: sai também do endereço
  useEffect(() => {
    if (details.value && !opened) details.close();
    // `details` é novo a cada desenho
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details.value, !opened]);

  if (modalities.length === 0) {
    return (
      <EmptyState
        title={t('Nenhuma modalidade ainda')}
        description={t('É o que falta para as inscrições começarem.')}
        action={<Button onClick={create}><Plus />{t('Criar a primeira')}</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageActions><Button size="lg" onClick={create}><Plus />{t('Nova modalidade')}</Button></PageActions>
      <p className="text-base">{rich`${<strong>{modalities.length}</strong>} ${modalities.length === 1 ? bit`modalidade` : bit`modalidades`}`}</p>
      {isUnchecked && <ErrorState compact message={t('Não foi possível conferir a pontuação')} onRetry={() => refetch()} />}
      {modalities.length >= SEARCH_FROM && <SearchInput label={t('Buscar modalidade')} value={search} onChange={setSearch} />}
      {found.length === 0 ? (
        <EmptyState title={t('Nenhuma modalidade com este nome')} />
      ) : (
        <RowList
          key={search}
          pageSize={20}
          label={t('Modalidades')}
          gridClassName="max-md:flex max-md:flex-wrap md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
          rows={found}
          rowKey={({ id }) => String(id)}
          onPick={({ id }) => details.open(String(id))}
          columns={[
            {
              header: t('Modalidade'),
              className: 'w-full',
              cell: modality => (
                <>
                  {modality.nome}
                  <span className="block text-sm font-normal text-muted-foreground">{describeModality(modality)}</span>
                </>
              ),
            },
            { header: t('Vagas'), cell: describeVacancies, className: 'md:text-base md:text-foreground' },
            {
              header: t('Situação'),
              cell: modality => (
                <span className="flex flex-wrap gap-x-3">
                  {modality.status !== 'Ativa' && <span className="font-medium text-foreground">{tSaved(modality.status)}</span>}
                  {!hasScoring(modality) && !isCancelledModality(modality) && <span className="font-medium text-olimpics-orange-strong">{t('Falta a pontuação')}</span>}
                </span>
              ),
            },
          ]}
        />
      )}
      {opened && (
        <ModalityDialog eventId={eventId} modality={opened} hasScoring={hasScoring(opened)} onClose={details.close} />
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
