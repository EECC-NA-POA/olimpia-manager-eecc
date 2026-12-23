import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Link, useSearchParams } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { SECTION_PARAM } from '@/components/navigation/tasks';
import { Button } from '@/components/ui/button';
import { formatDateOnly } from '@/lib/dates';
import { markdownComponents } from '@/lib/docs/markdownComponents';
import { DOCS } from '@/lib/docs/registry';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';

const LIST_SEARCH = `?${SECTION_PARAM}=documentations`;
/** Na URL: no celular o documento é uma tela própria, e o "voltar" volta para a lista */
const DOCUMENT_PARAM = 'documento';
const SEARCH_FROM = 7;

const sortedDocs = [...DOCS].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));

export function EventDocumentationsSection() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const openSlug = params.get(DOCUMENT_PARAM);
  // No computador sempre há um documento aberto ao lado da lista
  const shown = sortedDocs.find(({ slug }) => slug === openSlug) ?? sortedDocs[0];
  const found = sortedDocs.filter(({ title, description }) => matchesSearch(`${title} ${description}`, search));

  useEffect(() => { window.scrollTo(0, 0); }, [openSlug]);

  return (
    <div className="items-start gap-6 md:grid md:grid-cols-[280px_minmax(0,720px)]">
      <nav aria-label="Documentos" className={cn('space-y-3 md:sticky md:top-[calc(var(--shell-top,3.5rem)+1rem)]', openSlug && 'hidden md:block')}>
        {sortedDocs.length >= SEARCH_FROM && <SearchInput label="Buscar documento" value={search} onChange={setSearch} />}
        {found.length === 0 && <EmptyState title="Nenhum documento com esse nome" />}
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {found.map(({ slug, title, description, updatedAt }) => (
            <li key={slug}>
              <Link
                to={{ search: `${LIST_SEARCH}&${DOCUMENT_PARAM}=${slug}` }}
                aria-current={openSlug === slug ? 'page' : undefined}
                className={cn(
                  'flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  shown.slug === slug && 'md:bg-primary/10'
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold">{title}</span>
                  <span className="block text-sm text-muted-foreground">{description}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">Atualizado em {formatDateOnly(updatedAt)}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <article className={cn('min-w-0 rounded-xl border bg-card p-4 md:p-8', !openSlug && 'hidden md:block')}>
        <Button asChild variant="ghost" className="-ml-3 mb-2 px-3 text-gray-700 md:hidden">
          <Link to={{ search: LIST_SEARCH }}><ArrowLeft />Voltar para a lista</Link>
        </Button>
        <p className="mb-2 text-sm text-muted-foreground">{shown.category}, atualizado em {formatDateOnly(shown.updatedAt)}</p>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{shown.content}</ReactMarkdown>
      </article>
    </div>
  );
}
