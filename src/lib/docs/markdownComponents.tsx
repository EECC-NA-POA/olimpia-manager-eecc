import type { Components } from 'react-markdown';
import { ExternalLink } from 'lucide-react';

// Aparência de cada parte do texto das Documentações: tabela que rola sozinha no celular, código e links em nova aba
export const markdownComponents: Components = {
  // O h1 é o nome da tela. Sem a lista ao lado, esse nome já é o do documento.
  h1: ({ children }) => (
    <h2 className="font-display text-3xl font-bold mb-3 max-xl:hidden">
      {children}
    </h2>
  ),
  h2: ({ children }) => (
    <h2 className="font-display text-2xl font-bold text-primary mt-8 mb-2">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-lg font-semibold mt-6 mb-2">{children}</h3>
  ),
  p: ({ children }) => <p className="my-3 text-base leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-6 space-y-1 my-3 text-base">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-6 space-y-1 my-3 text-base">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-primary/40 pl-4 my-4 text-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-border" />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline hover:opacity-80 inline-flex items-center gap-0.5"
    >
      {children}
      <ExternalLink className="h-3 w-3 flex-shrink-0" />
    </a>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto my-6 rounded-lg border border-border">
      <table className="min-w-full text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y divide-border">{children}</tbody>,
  th: ({ children }) => <th className="px-4 py-2 text-left font-semibold max-xl:whitespace-nowrap xl:px-3">{children}</th>,
  // No celular a tabela rola de lado, mas a primeira coluna (número ou nome) não toma metade da tela
  td: ({ children }) => <td className="min-w-[9rem] px-4 py-2 align-top first:min-w-0 xl:min-w-0 xl:px-3">{children}</td>,
  code: ({ className, children }) => {
    const isBlock = !!className && className.includes('language-');
    if (isBlock) {
      return <code className={`font-mono ${className ?? ''}`}>{children}</code>;
    }
    return (
      <code className="break-words bg-muted rounded px-1.5 py-0.5 font-mono text-[0.85em]">{children}</code>
    );
  },
  pre: ({ children }) => (
    <pre className="bg-muted text-foreground rounded-lg p-4 overflow-x-auto my-4 text-sm">{children}</pre>
  ),
};
