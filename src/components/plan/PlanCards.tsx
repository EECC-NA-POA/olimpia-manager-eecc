import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { ModalityMini } from '@/components/venue/ModalityMini';
import type { PlanItem } from '@/hooks/usePlans';
import { matchesSearch } from '@/lib/text';
import type { PlanLinkState } from './planLinks';

const SEARCH_FROM = 8;

export interface PlanCardData {
  item: PlanItem;
  name: string;
  text: string;
  /** O que a organização ainda precisa fazer */
  notes?: string[];
}

interface PlanCardsProps {
  groups: { title: string; cards: PlanCardData[] }[];
  /** Para onde cada cartão leva */
  getPath: (modalityId: number) => string;
  emptyText: string;
}

/** As provas do evento em grupos, com busca quando são muitas */
export function PlanCards({ groups, getPath, emptyText }: PlanCardsProps) {
  const [search, setSearch] = useState('');
  const count = groups.reduce((sum, { cards }) => sum + cards.length, 0);
  const found = groups.map(({ title, cards }) => ({ title, cards: cards.filter(({ name }) => matchesSearch(name, search)) })).filter(({ cards }) => cards.length > 0);

  if (count === 0) return <EmptyState title="Nenhuma prova ainda" description={emptyText} />;
  return (
    <>
      {count > SEARCH_FROM && <SearchInput label="Buscar prova" value={search} onChange={setSearch} />}
      {found.length === 0 && <p className="py-8 text-center">Nenhuma prova com este nome.</p>}
      {found.map(({ title, cards }) => (
        <section key={title} aria-label={title}>
          <h2 className="mb-2 text-lg font-bold">{title}</h2>
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {cards.map(card => <li key={card.item.modalityId}><PlanCard {...card} to={getPath(card.item.modalityId)} /></li>)}
          </ul>
        </section>
      ))}
    </>
  );
}

const PlanCard = ({ item, name, text, notes = [], to }: PlanCardData & { to: string }) => (
  <Link
    to={to}
    state={{ fromList: true } satisfies PlanLinkState}
    className="flex h-full items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary active:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  >
    <ModalityMini modality={item.modality} fields={item.fields} />
    <span className="min-w-0 flex-1">
      <span className="block break-words font-semibold leading-5">{name}</span>
      <span className="block text-sm">{text}</span>
      {notes.map(note => <span key={note} className="block text-sm font-medium text-olimpics-orange-strong">{note}</span>)}
    </span>
    <ChevronRight className="h-5 w-5 shrink-0 text-gray-500" aria-hidden />
  </Link>
);
