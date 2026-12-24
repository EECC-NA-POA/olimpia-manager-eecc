import { t } from '@/i18n/t';

/** Lista de nomes dentro de uma confirmação: rola sozinha se for longa */
export const NameList = ({ items }: { items: string[] }) => (
  <ul tabIndex={0} aria-label={t('Pessoas')} className="max-h-48 list-disc space-y-1 overflow-y-auto rounded-lg bg-muted py-3 pl-8 pr-3 text-sm">
    {items.map((item, index) => <li key={index} className="break-words">{item}</li>)}
  </ul>
);
