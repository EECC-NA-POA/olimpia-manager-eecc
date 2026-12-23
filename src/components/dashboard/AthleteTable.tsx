import { getAthleteNote } from '@/components/athlete-card/athleteText';
import { ResponsiveTable, type ResponsiveColumn } from '@/components/ui/responsive-table';
import type { AthleteManagement, AthleteModality } from '@/lib/api';
import { getPaymentStatusDisplay, isConfirmedEnrollment, isPendingEnrollment } from '@/lib/athleteStatus';
import { StatusBadge } from './components/StatusBadge';
import { WhatsAppLink } from './components/WhatsAppLink';

interface AthleteTableProps {
  athletes: AthleteManagement[];
  currentUserId?: string;
  showBranch: boolean;
  onSelect: (athleteId: string) => void;
}

function ModalitiesText({ modalities }: { modalities: AthleteModality[] }) {
  const getNames = (isWanted: (status: string) => boolean) =>
    modalities.filter(({ status }) => isWanted(status)).map(({ modalidade }) => modalidade).join(', ');
  const confirmed = getNames(isConfirmedEnrollment);
  const pending = getNames(isPendingEnrollment);

  if (!confirmed && !pending) return <span className="text-muted-foreground">Nenhuma</span>;
  return (
    <>
      {confirmed}
      {pending && <span className="block font-medium text-amber-800">Para aprovar: {pending}</span>}
    </>
  );
}

/** As pessoas em tela larga. A linha inteira abre; o teclado abre pelo nome. */
export function AthleteTable({ athletes, currentUserId, showBranch, onSelect }: AthleteTableProps) {
  const columns: ResponsiveColumn<AthleteManagement>[] = [
    {
      header: 'Nome',
      className: 'w-[27%]',
      cell: athlete => {
        const note = getAthleteNote(athlete, athlete.id === currentUserId);
        return (
          <button type="button" aria-label={`Abrir ${athlete.nome_atleta}`} className="max-w-full break-words text-left text-base font-medium leading-snug">
            {athlete.nome_atleta}
            {note && <span className="text-sm font-normal text-muted-foreground"> ({note})</span>}
          </button>
        );
      },
    },
    { header: 'Nº', className: 'w-20 tabular-nums', cell: athlete => athlete.numero_identificador },
    ...(showBranch ? [{ header: 'Sede', className: 'w-[18%] text-muted-foreground', cell: (athlete: AthleteManagement) => athlete.filial_nome }] : []),
    {
      header: 'Pagamento',
      className: 'w-36',
      cell: athlete => {
        const { short, className } = getPaymentStatusDisplay(athlete.status_pagamento);
        return <StatusBadge label={short} className={className} />;
      },
    },
    { header: 'Modalidades', className: 'break-words', cell: athlete => <ModalitiesText modalities={athlete.modalidades} /> },
    {
      header: '',
      className: 'w-14 p-0',
      cell: ({ telefone, nome_atleta }) => telefone && <WhatsAppLink phone={telefone} name={nome_atleta} />,
    },
  ];

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <ResponsiveTable
        columns={columns}
        rows={athletes}
        rowKey={athlete => athlete.id}
        onRowClick={athlete => onSelect(athlete.id)}
        rowClassName={() => 'hover:bg-muted/40'}
        tableClassName="table-fixed [&_td]:py-2.5"
        headerClassName="bg-muted/40"
      />
    </div>
  );
}
