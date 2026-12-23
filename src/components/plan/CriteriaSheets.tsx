import type { ReactNode } from 'react';
import { getSavedVenue } from '@/lib/scoringTemplates';
import { isWorkVenue } from '@/lib/venues/criteria';
import { getCriteria, getKeypadMarks, getPanelSize, isBlind } from '@/lib/votes';
import type { SheetsProps } from './board';
import { Paper, PaperPage } from './PlanSheets';

const CELL = 'border border-gray-500 px-2';
/** `markCount`: as últimas colunas são para escrever a nota, todas da mesma largura */
const Table = ({ headers, rows, markCount = 0 }: { headers: ReactNode[]; rows: ReactNode[][]; markCount?: number }) => (
  <table className="w-full border-collapse text-left">
    <thead><tr>{headers.map((header, index) => <th key={index} style={index >= headers.length - markCount ? { width: `${Math.min(15, 66 / markCount)}%` } : undefined} className={`${CELL} py-1 align-bottom text-sm leading-4`}>{header}</th>)}</tr></thead>
    <tbody>{rows.map((cells, index) => <tr key={index} className="break-inside-avoid">{cells.map((cell, column) => <td key={column} className={`${CELL} h-10`}>{cell}</td>)}</tr>)}</tbody>
  </table>
);

/** Uma folha para cada jurado, na ordem da apresentação, e a lista da organização quando os trabalhos vão sem nome. Só existe no papel. */
export function CriteriaSheets({ title, printedAt, runners, entrants, fields }: SheetsProps) {
  const criteria = getCriteria(fields)?.parts ?? [];
  const { min = 0, max = 10 } = criteria[0]?.metadados ?? {};
  const hasHalves = !!criteria[0] && getKeypadMarks(criteria[0])?.some(mark => !Number.isInteger(mark));
  const panel = getPanelSize(fields) ?? 1;
  const hidesNames = isBlind(fields);
  const byId = new Map(entrants.map(entrant => [entrant.id, entrant]));
  const people = runners.map(({ id, lane }) => ({ number: lane, person: byId.get(id) }));
  const numberHeader = isWorkVenue(getSavedVenue(fields)) ? 'Trabalho' : 'Vez';
  const nameHeader = entrants.some(({ members }) => members) ? 'Equipe' : 'Nome';
  const criteriaHeaders = criteria.map(({ id, rotulo_campo: label, metadados }) => <span key={id}>{label}{(metadados?.peso ?? 1) > 1 && <><br />(vale {metadados!.peso})</>}</span>);

  const page = { title, printedAt };

  return (
    <Paper isLandscape={criteria.length > 4}>
      {Array.from({ length: panel }, (_, index) => (
        <PaperPage
          key={index}
          {...page}
          heading={`${panel > 1 ? `Jurado ${index + 1}` : 'Jurado'}: ______________________________`}
          hint={`Notas de ${min} a ${max}${hasHalves ? ', de meio em meio ponto' : ''}. Não precisa somar.`}
        >
          <Table
            markCount={criteria.length}
            headers={[numberHeader, ...(hidesNames ? [] : [nameHeader]), ...criteriaHeaders]}
            rows={people.map(({ number, person }) => [<strong key="numero" className="text-lg">{number}</strong>, ...(hidesNames ? [] : [person?.name]), ...criteria.map(() => '')])}
          />
        </PaperPage>
      ))}
      {hidesNames && (
        <PaperPage {...page} heading="Só para a organização: de quem é cada trabalho" hint="Não mostre esta folha para os jurados.">
          <Table headers={[numberHeader, nameHeader, 'Sede']} rows={people.map(({ number, person }) => [<strong key="numero" className="text-lg">{number}</strong>, person?.name, person?.branchName])} />
        </PaperPage>
      )}
    </Paper>
  );
}
