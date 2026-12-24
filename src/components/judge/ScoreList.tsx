import { type FormEvent, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { PagedRows } from '@/components/monitor/PagedRows';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { joinNames, searchPeople } from '@/lib/text';
import type { CampoModelo } from '@/types/dynamicScoring';
import { clearSavedNotices } from './clearSavedNotices';
import { type ConfirmableEntry, ConfirmScores } from './ConfirmScores';
import { type ListedEntry, ScoreRow } from './ScoreRow';
import { bit, t } from '@/i18n/t';

const STEP = 30;
/** Até aqui cabe em uma tela e meia: procurar com os olhos é mais rápido */
const SEARCH_FROM = 8;
const MAX_NAMES = 3;

type Side = 'missing' | 'scored';

export interface ScoreListEntry extends ListedEntry, Pick<ConfirmableEntry, 'scores'> {}

interface ScoreListProps {
  modalityId: number;
  /** Bateria ou modalidade: aparece na tela de conferir */
  context: string;
  /** "na bateria 2" */
  place?: string;
  fields: CampoModelo[];
  modelFields: CampoModelo[];
  entries: ScoreListEntry[];
  canEdit: boolean;
  isTeam?: boolean;
  /** Falso onde a página já tem a busca e os filtros dela */
  hasFilters?: boolean;
  waitingCount: number;
}

/** A lista do juiz, igual em toda modalidade: quanto falta, quem está sem nota e quem já tem. Outra bateria é outra lista: use `key`. */
export function ScoreList({ canEdit, isTeam = false, hasFilters = true, place, entries, waitingCount, ...target }: ScoreListProps) {
  const { key: address } = useLocation();
  const [search, setSearch] = useState('');
  /** Quem dá a última nota continua em "Sem nota", que diz que acabou */
  const [firstSide] = useState<Side>(() => entries.some(({ score }) => !score) ? 'missing' : 'scored');
  const [chosenSide, setChosenSide] = useState<Side | null>(null);
  const side = chosenSide ?? (canEdit ? firstSide : 'scored');

  const isLong = entries.length > SEARCH_FROM;
  const hasSides = hasFilters && (!isTeam || isLong);
  const isSearching = hasFilters && isLong && !!search.trim();
  const found = searchPeople(entries, search);
  const scored = entries.filter(({ score }) => score);
  const missingCount = entries.length - scored.length;
  const progress = { scored: scored.length, total: entries.length, place, isConfirmed: scored.every(({ isConfirmed }) => isConfirmed) };
  /** Quem passa a folha no computador digita o número e dá Enter, sem mouse. Na volta a busca está vazia para o próximo. */
  const openFound = (event: FormEvent) => {
    event.preventDefault();
    const exact = found.filter(({ number }) => number === search.trim());
    const [match, ...others] = exact.length > 0 ? exact : found;
    if (!match?.onOpen || others.length > 0) return;
    clearSavedNotices();
    match.onOpen();
    setSearch('');
  };
  const correctHint = canEdit && t`Toque na ${isTeam ? bit`equipe` : bit`pessoa`} para corrigir.`;

  return (
    <div className="space-y-3">
      <DoubtfulNotice key={address} entries={entries} />

      <div className="grid gap-3 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-4">
        <div className="lg:order-1 xl:order-2">
          {canEdit
            ? <ConfirmScores {...target} entries={entries} progress={progress} waitingCount={waitingCount} />
            : <p>{t`${progress.scored} de ${progress.total} com nota${place && bit` ${place}`}`}</p>}
        </div>
        {hasSides && !isSearching && (
          <Tabs value={side} onValueChange={value => setChosenSide(value as Side)}>
            <TabsList aria-label={t('Qual lista mostrar')} className="w-full lg:w-auto">
              <TabsTrigger value="missing" count={missingCount} className="lg:px-4">{t('Sem nota')}</TabsTrigger>
              <TabsTrigger value="scored" count={scored.length} className="lg:px-4">{t('Com nota')}</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        {hasFilters && isLong && (
          <form className="lg:order-2 lg:w-full xl:order-1 xl:w-auto xl:min-w-72 xl:flex-1" onSubmit={openFound}>
            <SearchInput label={isTeam ? t('Buscar equipe') : t('Buscar por nome ou número')} value={search} onChange={setSearch} />
          </form>
        )}
      </div>

      {isSearching ? (
        <Rows key={search} entries={found} canEdit={canEdit} emptyText={isTeam ? t('Nenhuma equipe com este nome.') : t('Ninguém com este nome ou número.')} />
      ) : !hasSides ? (
        <>
          {/* Onde é a página que filtra, cada filtro é outra lista */}
          <Rows key={hasFilters ? undefined : entries.map(({ id }) => id).join()} entries={entries} canEdit={canEdit} />
          {/* Embaixo: aparece com a primeira nota, e em cima empurraria a lista */}
          {scored.length > 0 && correctHint && <p className="text-sm text-muted-foreground">{correctHint}</p>}
        </>
      ) : side === 'scored' ? (
        <>
          {scored.length > 0 && correctHint && <p className="text-sm text-muted-foreground">{correctHint}</p>}
          <Rows key={side} entries={entries} canEdit={canEdit} side={side} emptyText={isTeam ? t('Nenhuma equipe com nota ainda.') : t('Ninguém com nota ainda.')} />
        </>
      ) : missingCount === 0 && canEdit ? (
        <div className="space-y-4 py-8 text-center">
          <p className="text-lg font-semibold">{isTeam ? t('Todas estão com nota.') : t('Todos estão com nota.')}</p>
          <Button variant="outline" className="h-12 text-base" onClick={() => setChosenSide('scored')}>{t('Ver os resultados')}</Button>
        </div>
      ) : (
        <Rows key={side} entries={entries} canEdit={canEdit} side={side} emptyText={isTeam ? t('Todas estão com nota.') : t('Todos estão com nota.')} />
      )}
    </div>
  );
}

/** "Bia Rocha (nº 101), Ana Prates (nº 102) e mais 2" */
function describeNames(entries: ListedEntry[]) {
  const names = entries.slice(0, MAX_NAMES).map(({ name, number }) => number ? t`${name} (nº\u00A0${number})` : name);
  const rest = entries.length - names.length;
  return rest > 0 ? t`${names.join(', ')} e mais ${rest}` : joinNames(names);
}

/** O nome que chega na releitura espera o juiz abrir ou fechar alguma coisa (`key`): entrando sozinho, empurraria a lista embaixo do dedo */
function DoubtfulNotice({ entries }: { entries: ListedEntry[] }) {
  const [doubtful] = useState(() => entries.filter(({ hasTwoAnswers }) => hasTwoAnswers));
  if (doubtful.length === 0) return null;
  return (
    <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-amber-900">
      <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
      <span className="min-w-0 break-words">{t`Dois juízes deram notas diferentes para ${describeNames(doubtful)}.`}</span>
    </p>
  );
}

interface RowsProps {
  entries: ScoreListEntry[];
  canEdit: boolean;
  /** Sem isto, mostra todos */
  side?: Side;
  emptyText?: string;
}

/**
 * A nota que chega com a lista à vista não tira nenhuma linha do lugar: o dedo já está indo nela, e cairia na pessoa de baixo.
 * A de outro juiz fica ali como notícia. A deste, que demorou a subir, só até ele abrir ou fechar alguma coisa.
 */
function Rows({ entries, canEdit, side, emptyText }: RowsProps) {
  const { key: address } = useLocation();
  const isHere = ({ score }: ScoreListEntry) => !side || !!score === (side === 'scored');
  const [firstIds] = useState(() => new Set(entries.filter(isHere).map(({ id }) => id)));
  const [settled, setSettled] = useState({ address: '', ids: new Set<string>(), waitingIds: new Set<string>() });
  if (settled.address !== address) {
    const pick = (isPicked: (entry: ScoreListEntry) => boolean) => new Set(entries.filter(isPicked).map(({ id }) => id));
    setSettled({ address, ids: pick(({ isMine }) => isMine), waitingIds: pick(({ isWaiting }) => isWaiting) });
  }
  const isLate = ({ id }: ScoreListEntry) => !firstIds.has(id) && !settled.ids.has(id);
  const inPlace = entries.flatMap((entry): ScoreListEntry[] => {
    if (isHere(entry)) return isLate(entry) ? [] : [entry];
    if (side !== 'missing' || !firstIds.has(entry.id) || settled.ids.has(entry.id)) return [];
    // Sem um resultado curto, só o aviso: a nota inteira faria a linha crescer e empurrar as de baixo
    const result = entry.score!.situation ?? entry.score!.main;
    const note = entry.isUnsaved ? entry.note : entry.isMine ? (result ? t`Salva: ${result}` : t('Nota salva')) : null;
    return [{ ...entry, score: null, note, news: entry.isMine ? undefined : result ? t`Outro juiz: ${result}` : t('Nota de outro juiz') }];
  });
  const shown = [...inPlace, ...entries.filter(entry => isHere(entry) && isLate(entry))]
    .map(entry => ({ ...entry, isSent: !entry.isWaiting && settled.waitingIds.has(entry.id) }));
  const hasNumbers = entries.some(({ number }) => number);
  if (shown.length === 0) return <p className="py-8 text-center">{emptyText}</p>;
  return (
    <PagedRows items={shown} step={STEP}>
      {/* Pelo lugar, e não pela pessoa: quem ganha nota sai, e o teclado continua na próxima */}
      {entry => <ScoreRow key={shown.indexOf(entry)} entry={entry} hasNumbers={hasNumbers} canEdit={canEdit} />}
    </PagedRows>
  );
}
