import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Link, useSearchParams } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { DetailHeader } from '@/components/navigation/PageHeader';
import { SECTION_PARAM } from '@/components/navigation/tasks';
import { useMediaQuery } from '@/hooks/use-mobile';
import { formatDateOnly } from '@/lib/dates';
import { markdownComponents } from '@/lib/docs/markdownComponents';
import { DOCS } from '@/lib/docs/registry';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';

const DOCUMENT_PARAM = 'documento';
const getDocumentSearch = (slug: string) => `?${SECTION_PARAM}=documentations&${DOCUMENT_PARAM}=${slug}`;
const SEARCH_FROM = 7;

const sortedDocs = [...DOCS].sort((first, second) => second.updatedAt.localeCompare(first.updatedAt));

/** Lista e documento lado a lado. Sem largura para os dois, o documento abre em tela própria. */
export function EventDocumentationsSection() {
  const [params] = useSearchParams();
  const isSideBySide = useMediaQuery('(min-width: 1280px)');
  const [search, setSearch] = useState('');
  const openSlug = params.get(DOCUMENT_PARAM);
  // Lado a lado sempre há um documento aberto
  const shown = sortedDocs.find(({ slug }) => slug === openSlug) ?? sortedDocs[0];
  const found = sortedDocs.filter(({ title, description }) => matchesSearch(`${title} ${description}`, search));

  useEffect(() => { window.scrollTo(0, 0); }, [openSlug]);

  return (
    <div className="items-start gap-6 xl:grid xl:grid-cols-[280px_minmax(0,720px)]">
      {openSlug && !isSideBySide && <DetailHeader title={shown.title} />}
      <nav aria-label="Documentos" className={cn('space-y-3 xl:sticky xl:top-4', openSlug && 'hidden xl:block')}>
        {sortedDocs.length >= SEARCH_FROM && <SearchInput label="Buscar documento" value={search} onChange={setSearch} />}
        {found.length === 0 && <EmptyState title="Nenhum documento com esse nome" />}
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {found.map(({ slug, title, description, updatedAt }) => (
            <li key={slug}>
              <Link
                to={{ search: getDocumentSearch(slug) }}
                state={{ fromList: true }}
                aria-current={openSlug === slug ? 'page' : undefined}
                className={cn(
                  'flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                  shown.slug === slug && 'xl:bg-primary/10'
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

      {/* Em tela própria, o nome do documento já está no alto da página */}
      <article className={cn('min-w-0 max-w-[720px] rounded-xl border bg-card p-4 max-xl:[&_h1]:hidden md:p-8', !openSlug && 'hidden xl:block')}>
        <p className="mb-2 text-sm text-muted-foreground">{shown.category}, atualizado em {formatDateOnly(shown.updatedAt)}</p>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{shown.content}</ReactMarkdown>
      </article>
    </div>
  );
}
