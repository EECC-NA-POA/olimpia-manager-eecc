import { useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ignoreSecondTap } from '@/hooks/useSingleTap';
import { formatDocument, formatPhone } from '@/lib/masks';
import { cn } from '@/lib/utils';
import { SearchInput } from './components/SearchInput';
import { WhatsAppLink } from './components/WhatsAppLink';
import { PrintableEnrollments } from './enrollments/PrintableEnrollments';
import type { EnrolledUser } from './types/enrollmentTypes';
import { countEnrolled, filterEnrollments, groupByModality } from './utils/enrollmentUtils';

export function ModalityEnrollments({ enrollments }: { enrollments: EnrolledUser[] }) {
  const [search, setSearch] = useState('');
  const [toggled, setToggled] = useState<string[]>([]);
  const groups = groupByModality(filterEnrollments(enrollments, search));
  const hasOneBranch = new Set(enrollments.map(({ filial }) => filial)).size === 1;

  // Buscando, as modalidades já vêm abertas, e o toque fecha
  const isOpen = (modality: string) => toggled.includes(modality) !== !!search.trim();
  const toggle = (modality: string) => {
    ignoreSecondTap();
    setToggled(toggled.includes(modality) ? toggled.filter(current => current !== modality) : [...toggled, modality]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 md:flex-row">
        <div className="flex-1">
          <SearchInput label="Buscar nome ou documento" value={search} onChange={value => { setSearch(value); setToggled([]); }} />
        </div>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer />
          Imprimir lista
        </Button>
      </div>

      {groups.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">Ninguém encontrado com esta busca.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {groups.map(({ modality, total, branches }) => (
            <li key={modality}>
              <button
                type="button"
                aria-expanded={isOpen(modality)}
                onClick={() => toggle(modality)}
                className={cn('flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', isOpen(modality) && 'bg-accent/50')}
              >
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
                  <span className="min-w-0 flex-1 basis-40 break-words font-semibold leading-snug">{modality}</span>
                  <span className="text-sm text-muted-foreground">{countEnrolled(total)}</span>
                </span>
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-primary transition-transform', isOpen(modality) && 'rotate-180')} />
              </button>
              {isOpen(modality) && branches.map(({ name, people }) => (
                <section key={name} className="border-t">
                  {!hasOneBranch && <h3 className="bg-muted/60 px-4 py-1.5 text-sm font-medium">{name} ({people.length})</h3>}
                  <ul className="divide-y">
                    {people.map(person => <PersonLine key={person.id} person={person} />)}
                  </ul>
                </section>
              ))}
            </li>
          ))}
        </ul>
      )}
      <PrintableEnrollments groups={groups} />
    </div>
  );
}

function PersonLine({ person }: { person: EnrolledUser }) {
  const [mailbox, domain] = (person.email ?? '').split('@');
  return (
    <li className="flex min-h-14 items-center gap-2 py-1.5 pl-4 pr-2">
      <div className="min-w-0 flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_9.5rem_7.5rem_minmax(0,1.1fr)] lg:items-center lg:gap-4">
        <p className="break-words font-medium leading-snug">{person.nome_atleta}</p>
        <p className="text-sm text-muted-foreground lg:text-foreground">{formatDocument(person.tipo_documento, person.numero_documento)}</p>
        <p className="hidden whitespace-nowrap text-sm lg:block">{formatPhone(person.telefone)}</p>
        {/* Sem espaço para a linha toda, o e-mail quebra depois do @ */}
        <p className="hidden text-sm [overflow-wrap:anywhere] lg:block">{mailbox}{domain && <>@<wbr />{domain}</>}</p>
      </div>
      {person.telefone && <WhatsAppLink phone={person.telefone} name={person.nome_atleta} />}
    </li>
  );
}
