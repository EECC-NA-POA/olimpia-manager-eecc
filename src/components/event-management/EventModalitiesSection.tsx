import { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ActionBar } from '@/components/dashboard/components/ActionBar';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { RowList } from '@/components/ui/row-list';
import { matchesSearch } from '@/lib/text';
import { CreateModalityForm } from './modalities/CreateModalityForm';
import { ModalityDialog } from './modalities/ModalityDialog';
import { describeModality, describeVacancies } from './modalities/modalityQuestions';
import { SECTION_PARAM } from './scoring-rules/setupLink';
import { isReady, type ModalityRules, useModalityRules } from './scoring-rules/useModalityRules';

const LIST_SEARCH = `?${SECTION_PARAM}=modalities`;
/** Na URL: o "voltar" do celular sai das perguntas e volta para a lista */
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
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const openRules = modalities.find(({ modalityId }) => modalityId === openId);
  const found = modalities.filter(({ modality }) => matchesSearch(`${modality.nome} ${describeModality(modality)}`, search));
  const create = () => navigate({ search: `${LIST_SEARCH}&${NEW_MODALITY_PARAM}=1` }, { state: { fromList: true } });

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
    <div className="flex flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-base"><strong>{modalities.length}</strong> {modalities.length === 1 ? 'modalidade' : 'modalidades'}</p>
        <Button className="hidden md:inline-flex" onClick={create}><Plus />Nova modalidade</Button>
      </div>
      {modalities.length >= SEARCH_FROM && <SearchInput label="Buscar modalidade" value={search} onChange={setSearch} />}
      {found.length === 0 ? (
        <EmptyState title="Nenhuma modalidade com este nome" />
      ) : (
        <RowList
          key={search}
          pageSize={20}
          label="Modalidades"
          gridClassName="grid-cols-[auto_minmax(0,1fr)] md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
          rows={found}
          rowKey={({ modalityId }) => String(modalityId)}
          onPick={({ modalityId }) => setOpenId(modalityId)}
          columns={[
            {
              header: 'Modalidade',
              className: 'col-span-2 md:col-span-1',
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
                  {!isReady(rules) && <span className="font-medium text-olimpics-orange-strong">Falta a pontuação</span>}
                </span>
              ),
            },
          ]}
        />
      )}
      <div className="contents md:hidden">
        <ActionBar><Button className="w-full" onClick={create}><Plus />Nova modalidade</Button></ActionBar>
      </div>
      {openRules && (
        <ModalityDialog eventId={eventId} modality={openRules.modality} hasScoring={isReady(openRules)} onClose={() => setOpenId(null)} />
      )}
    </div>
  );
}

/** As perguntas da modalidade nova, em tela própria */
export function NewModality({ eventId }: { eventId: string }) {
  const [, setParams] = useSearchParams();
  const [formNumber, setFormNumber] = useState(0);
  return (
    <div className="mx-auto w-full max-w-[560px] rounded-xl border bg-card p-4 md:p-6">
      <CreateModalityForm
        key={formNumber}
        eventId={eventId}
        listSearch={LIST_SEARCH}
        onRestart={() => setFormNumber(number => number + 1)}
        exitButton={(
          <Button type="button" variant="ghost" className="-ml-3 px-3 text-gray-700" onClick={() => setParams({ [SECTION_PARAM]: 'modalities' }, { replace: true })}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        )}
      />
    </div>
  );
}
