import { useEffect } from 'react';
import { format } from 'date-fns';
import { createPortal } from 'react-dom';
import { getHeatNumbers, getHeatRunners, type Runner } from '@/lib/heats';
import { FINAL_HEAT } from '@/lib/scoring';
import { getHeatTitle, type HeatPerson } from './heatText';

interface HeatSheetsProps {
  title: string;
  printedAt: Date;
  runners: Runner[];
  /** Zero em prova sem raias */
  lanes: number;
  byId: Map<string, HeatPerson>;
  isTeam: boolean;
}

/** Linhas a mais, para escrever quem entrou na hora */
const EXTRA_ROWS = 3;

/** Uma folha por bateria, para anotar os tempos à mão. Só existe no papel: a tela não mostra. */
export function HeatSheets({ title, printedAt, runners, lanes, byId, isTeam }: HeatSheetsProps) {
  useEffect(() => { window.print(); }, []);

  const numbers = getHeatNumbers(runners);
  const heats = [...numbers, ...(getHeatRunners(runners, FINAL_HEAT).length > 0 ? [FINAL_HEAT] : [])];
  const headers = [...(lanes > 0 ? ['Raia'] : []), ...(isTeam ? ['Equipe', 'Atletas'] : ['Nº', 'Nome', 'Sede']), 'Tempo', 'Observação'];

  return createPortal(
    <div className="hidden print:block">
      <style>{'@media print { #root { display: none } @page { margin: 1.5cm } }'}</style>
      {heats.map(heat => {
        const current = getHeatRunners(runners, heat);
        const lastLane = Math.max(lanes, ...current.map(({ lane }) => lane ?? 0));
        const rows: { lane: number | null; runner?: Runner }[] = lanes > 0
          ? [
            ...Array.from({ length: lastLane }, (_, index) => ({ lane: index + 1, runner: current.find(({ lane }) => lane === index + 1) })),
            ...current.filter(({ lane }) => lane === null).map(runner => ({ lane: null, runner })),
          ]
          : [...current.map(runner => ({ lane: null, runner })), ...Array.from({ length: EXTRA_ROWS }, () => ({ lane: null }))];
        return (
          <section key={heat} className="text-black" style={{ breakAfter: 'page' }}>
            <h1 className="text-2xl font-bold">{title}</h1>
            <p className="mb-4 flex justify-between text-lg"><strong>{getHeatTitle(heat, numbers.length)}</strong><span>Impresso em {format(printedAt, "dd/MM 'às' HH:mm")}</span></p>
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>{headers.map(header => <th key={header} className="border border-gray-500 px-2 py-1">{header}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(({ lane, runner }, index) => {
                  const person = runner && byId.get(runner.id);
                  const cells = [...(lanes > 0 ? [lane ?? ''] : []), ...(isTeam ? [person?.name, person?.detail] : [person?.number, person?.name, person?.detail]), '', ''];
                  return <tr key={index}>{cells.map((cell, column) => <td key={column} className="h-12 border border-gray-500 px-2">{cell}</td>)}</tr>;
                })}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>,
    document.body,
  );
}
