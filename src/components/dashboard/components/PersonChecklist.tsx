import { type ReactNode, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { MoreButton } from '@/components/ui/row-box';
import { countText, matchesSearch, normalizeText } from '@/lib/text';
import { SearchInput } from './SearchInput';
import { bit, t } from '@/i18n/t';

const STEP = 50;
const SEARCH_FROM = 8;

export interface ChecklistPerson {
  id: string;
  name: string;
  /** Número no evento: só aparece quando o nome se repete na lista */
  number?: string | null;
  /** Sede da pessoa: a busca também procura por ela */
  detail?: string;
  badge?: ReactNode;
  /** Em destaque, depois da sede */
  warning?: string | null;
}

interface PersonChecklistProps {
  people: ChecklistPerson[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
}

/** Lista para marcar várias pessoas. A linha inteira marca; a busca não desmarca quem saiu da vista. */
export function PersonChecklist({ people, selectedIds, onChange }: PersonChecklistProps) {
  const id = useId();
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(STEP);

  const selected = new Set(selectedIds);
  const names = people.map(({ name }) => normalizeText(name));
  const isRepeated = (name: string) => names.indexOf(normalizeText(name)) !== names.lastIndexOf(normalizeText(name));
  const found = people.filter(({ name, detail = '' }) => matchesSearch(`${name} ${detail}`, search));
  const isAllSelected = found.length > 0 && found.every(person => selected.has(person.id));
  const hiddenCount = found.length - visibleCount;

  const toggle = (personId: string) =>
    onChange(selected.has(personId) ? selectedIds.filter(current => current !== personId) : [...selectedIds, personId]);

  const toggleAll = () => {
    const foundIds = new Set(found.map(person => person.id));
    const others = selectedIds.filter(current => !foundIds.has(current));
    onChange(isAllSelected ? others : [...others, ...foundIds]);
  };

  return (
    <div className="space-y-3">
      {people.length > SEARCH_FROM && (
        <SearchInput
          label={people.some(({ detail }) => detail) ? t('Buscar por nome ou sede') : undefined}
          value={search}
          onChange={value => { setSearch(value); setVisibleCount(STEP); }}
        />
      )}

      {found.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">{t('Ninguém encontrado.')}</p>
      ) : (
        <>
          {/* Fora da lista: grudado na primeira pessoa, um toque errado marcava todo mundo */}
          <div className="flex min-h-11 items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {selectedIds.length === 0 ? t('Nenhuma marcada') : countText(selectedIds.length, t('marcada'), t('marcadas'))}
            </p>
            {found.length > 1 && (
              <Button type="button" variant="link" className="px-0" onClick={toggleAll}>
                {t`${isAllSelected ? bit`Desmarcar` : bit`Marcar`} as ${found.length}`}
              </Button>
            )}
          </div>
          <div className="overflow-hidden rounded-xl border bg-card">
            <ul className="divide-y">
              {found.slice(0, visibleCount).map(({ id: personId, name, number, detail, warning, badge }) => (
                <li key={personId}>
                  <label htmlFor={`${id}-${personId}`} className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5">
                    <Checkbox id={`${id}-${personId}`} checked={selected.has(personId)} onCheckedChange={() => toggle(personId)} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium leading-snug">
                        {name}
                        {number && isRepeated(name) && <span className="font-normal text-muted-foreground"> {t`(nº ${number})`}</span>}
                      </span>
                      {(detail || warning) && (
                        <span className="block text-sm text-muted-foreground">
                          {detail}
                          {warning && (
                            <span className="font-medium text-amber-800 max-sm:block">
                              {detail && <span className="max-sm:hidden"> · </span>}
                              {warning}
                            </span>
                          )}
                        </span>
                      )}
                      {badge}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {hiddenCount > 0 && (
              <div className="border-t p-3">
                <MoreButton hiddenCount={hiddenCount} onClick={() => setVisibleCount(visibleCount + STEP)} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
