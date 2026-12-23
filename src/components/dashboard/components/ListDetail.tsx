import { type ReactNode, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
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
  changeLabel: ReactNode;
  children: (id: string) => ReactNode;
}

/** O que ficou aberto por último: o menu troca de seção sem levar a escolha no endereço */
const lastOpened = new Map<string, string>();

/** Um item por vez. No celular, ou a lista ou o item aberto; no computador, os dois lado a lado. */
export function ListDetail({ param, options, searchLabel, changeLabel, children }: ListDetailProps) {
  const isWide = useMediaQuery('(min-width: 1024px)');
  const { value, open, close } = useUrlPanel(param);
  const [params, setParams] = useSearchParams();
  const chosen = options.find(({ id }) => id === value) ?? (isWide || options.length === 1 ? options[0] : undefined);

  const isEntering = useRef(true);
  useEffect(() => {
    const last = lastOpened.get(param);
    if (value) lastOpened.set(param, value);
    else if (last && isEntering.current && options.some(({ id }) => id === last)) {
      setParams({ ...Object.fromEntries(params), [param]: last }, { replace: true });
    } else lastOpened.delete(param);
    isEntering.current = false;
    // Só quando a escolha muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Tocar em um item no celular troca a tela inteira: o leitor de tela precisa saber onde está
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousId = useRef(chosen?.id);
  useEffect(() => {
    if (chosen && chosen.id !== previousId.current) titleRef.current?.focus({ preventScroll: isWide });
    previousId.current = chosen?.id;
  }, [chosen, isWide]);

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
      <div className="flex items-center justify-between gap-3">
        <h2 ref={titleRef} tabIndex={-1} className="min-w-0 scroll-mt-20 break-words text-lg font-semibold leading-snug outline-none">{chosen.name}</h2>
        {!isWide && options.length > 1 && (
          <Button variant="outline" className="shrink-0 px-3" onClick={close}>{changeLabel}</Button>
        )}
      </div>
      {children(chosen.id)}
    </div>
  );
  if (!isWide || !list) return detail;

  return (
    <div className="grid grid-cols-[17.5rem_minmax(0,1fr)] items-start gap-8">
      {list}
      {detail}
    </div>
  );
}
