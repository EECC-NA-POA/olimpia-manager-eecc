import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { getHeatNumbers, getHeatRunners, type Runner } from '@/lib/heats';
import { describeTurn, HEAT_TEXT, type PlanText, toSentence } from '@/lib/planText';
import { describeTeam } from '@/lib/relay';
import { FINAL_HEAT } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import type { SheetsProps } from './board';
import { showDate } from '@/i18n/format';
import { t } from '@/i18n/t';

/** Linhas a mais, para escrever quem entrou na hora */
const EXTRA_ROWS = 3;

interface PlanSheetsProps extends SheetsProps {
  text?: PlanText;
  /** "Raia". Sem ele, a folha não tem a coluna do lugar. */
  laneHeader?: string;
  /** Os lugares que saem mesmo vazios */
  lanes?: number[];
  /** Colunas em branco, para o juiz escrever */
  columns: string[];
  hint?: string;
  /** Muitas colunas pedem a folha deitada, com letra e linhas menores para caber em uma página */
  isLandscape?: boolean;
}

/** Já abre a impressão. Só existe no papel: a tela não mostra. */
export function Paper({ isLandscape, children }: { isLandscape?: boolean; children: ReactNode }) {
  useEffect(() => { window.print(); }, []);
  return createPortal(
    <div className="hidden print:block">
      {/* O fundo cinza do site gastaria tinta */}
      <style>{`@media print { #root { display: none } body { background: white !important } @page { margin: 1.2cm; size: A4 ${isLandscape ? 'landscape' : 'portrait'} } }`}</style>
      {children}
    </div>,
    document.body,
  );
}

interface PaperTitleProps {
  title: string;
  heading: string;
  /** Como preencher */
  hint?: string;
  printedAt: Date;
}

/** O nome da prova, o que a folha traz e a hora em que saiu */
export const PaperTitle = ({ title, heading, hint, printedAt }: PaperTitleProps) => (
  <>
    <h1 className="text-2xl font-bold">{title}</h1>
    <p className="flex justify-between gap-4 text-lg">
      <strong>{heading}</strong>
      <span className="shrink-0 text-base">{t`Impresso em ${showDate(printedAt, t("dd/MM 'às' HH:mm"))}`}</span>
    </p>
    {hint && <p>{hint}</p>}
  </>
);

/** Uma folha em branco. O `px-px` guarda a borda da tabela, que a margem cortaria. */
export const PaperSheet = ({ children }: { children: ReactNode }) => (
  <section className="px-px text-black" style={{ breakAfter: 'page' }}>{children}</section>
);

export const PaperPage = ({ children, ...head }: PaperTitleProps & { children: ReactNode }) => (
  <PaperSheet>
    <PaperTitle {...head} />
    <div className="mt-3">{children}</div>
  </PaperSheet>
);

/** Uma folha por vez, para anotar à mão */
export function PlanSheets({ title, printedAt, runners, entrants, text = HEAT_TEXT, laneHeader, lanes = [], columns, hint, isLandscape, plan }: PlanSheetsProps) {
  const byId = new Map(entrants.map(entrant => [entrant.id, entrant]));
  const isTeam = entrants.some(({ members }) => members);
  const numbers = getHeatNumbers(runners);
  const heats = [...numbers, ...(getHeatRunners(runners, FINAL_HEAT).length > 0 ? [FINAL_HEAT] : [])];
  const headers = [...(laneHeader ? [laneHeader] : []), ...(isTeam ? [t('Equipe'), t('Atletas')] : [t('Nº'), t('Nome'), t('Sede')]), ...columns];

  const getRows = (heat: number): { lane: number | null; runner?: Runner }[] => {
    const current = getHeatRunners(runners, heat);
    const extra = Array.from({ length: EXTRA_ROWS }, () => ({ lane: null }));
    if (!laneHeader || lanes.length === 0) return [...current.map(runner => ({ lane: runner.lane, runner })), ...extra];
    const all = [...new Set([...lanes, ...current.flatMap(({ lane }) => lane ?? [])])].sort((a, b) => a - b);
    return [
      ...all.map(lane => ({ lane, runner: current.find(runner => runner.lane === lane) })),
      ...current.filter(({ lane }) => lane === null).map(runner => ({ lane: null, runner })),
    ];
  };

  return (
    <Paper isLandscape={isLandscape}>
      {heats.map(heat => (
        <PaperPage
          key={heat}
          title={title}
          // Com uma vez só, ela não tem nome, como nas telas
          heading={heat === FINAL_HEAT ? toSentence(describeTurn(text, heat)) : numbers.length > 1 ? t`${toSentence(describeTurn(text, heat))} de ${numbers.length}` : ''}
          hint={hint}
          printedAt={printedAt}
        >
          <table className={cn('w-full border-collapse text-left', isLandscape && 'text-sm leading-tight')}>
            <thead>
              <tr>{headers.map(header => <th key={header} className={cn('border border-gray-500 px-2 py-1', columns.includes(header) && (columns.length > 2 ? 'min-w-14' : 'min-w-28'))}>{header}</th>)}</tr>
            </thead>
            <tbody>
              {getRows(heat).map(({ lane, runner }, index) => {
                const person = runner && byId.get(runner.id);
                const cells = [
                  ...(laneHeader ? [lane ?? ''] : []),
                  ...(isTeam ? [person?.name, person && describeTeam(person, plan)] : [person?.number, person?.name, person?.branchName]),
                  ...columns.map(() => ''),
                ];
                return <tr key={index}>{cells.map((cell, column) => <td key={column} className={cn('border border-gray-500 px-2', isLandscape ? 'h-9' : 'h-12')}>{cell}</td>)}</tr>;
              })}
            </tbody>
          </table>
        </PaperPage>
      ))}
    </Paper>
  );
}
