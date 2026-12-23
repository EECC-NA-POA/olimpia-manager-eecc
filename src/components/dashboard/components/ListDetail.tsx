import { type ReactNode, useEffect, useRef } from 'react';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { useMediaQuery } from '@/hooks/use-mobile';
import { useUrlPanel } from '@/hooks/useUrlPanel';
import { ListRow } from './ListRow';
import { SearchableList } from './SearchableList';

export interface ListDetailOption {
  id: string;
  name: string;
  /** Como está: "3 grupos", "Faltam 2 de 6" */
  status?: string;
  /** Falta fazer alguma coisa neste item */
  isPending?: boolean;
}

interface ListDetailProps {
  /** Nome da escolha na URL: o voltar do celular devolve a lista, e recarregar não perde o lugar */
  param: string;
  options: ListDetailOption[];
  searchLabel: string;
  /** Nome da tela com o item aberto, no celular */
  getTitle: (name: string) => string;
  children: (id: string) => ReactNode;
}

/** Um item por vez. No celular, a lista ou o item aberto; no computador, os dois lado a lado. */
export function ListDetail({ param, options, searchLabel, getTitle, children }: ListDetailProps) {
  const isWide = useMediaQuery('(min-width: 1024px)');
  const { value, open, close } = useUrlPanel(param);
  const chosen = options.find(({ id }) => id === value) ?? (isWide || options.length === 1 ? options[0] : undefined);

  // No computador a lista continua na tela: o teclado vai direto para o que abriu
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousId = useRef(chosen?.id);
  useEffect(() => {
    if (chosen && chosen.id !== previousId.current) titleRef.current?.focus();
    previousId.current = chosen?.id;
  }, [chosen]);

  const list = options.length > 1 && (
    <SearchableList items={options} getText={({ name }) => name} searchLabel={searchLabel}>
      {({ id, name, status, isPending }) => (
        <ListRow key={id} title={name} detail={status} isPending={isPending} isCurrent={id === chosen?.id} onClick={() => open(id)} />
      )}
    </SearchableList>
  );
  if (!chosen) return list;

  const detail = (
    <div key={chosen.id} className="min-w-0 space-y-4">
      {list && !isWide
        ? <DetailHeader title={getTitle(chosen.name)} onBack={close} />
        : <h2 ref={titleRef} tabIndex={-1} className="break-words text-lg font-semibold leading-snug outline-none">{chosen.name}</h2>}
      {children(chosen.id)}
    </div>
  );
  if (!isWide || !list) return detail;

  return (
    <div className="grid grid-cols-[17.5rem_minmax(0,1fr)] items-start gap-8">
      {/* Fica à vista enquanto o outro lado rola. O respiro é do contorno de foco, que a rolagem cortaria. */}
      <div className="sticky top-5 -m-1 max-h-[calc(100vh-2.5rem)] overflow-y-auto p-1">{list}</div>
      {detail}
    </div>
  );
}
