import { type ReactNode, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { useSearchParams } from 'react-router-dom';
import { Columns } from '@/components/dashboard/charts/Columns';
import { RankedBars } from '@/components/dashboard/charts/RankedBars';
import { HeroCard, StatCard, StatLabel } from '@/components/dashboard/charts/StatCard';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAttendanceReport } from '@/hooks/useAttendance';
<<<<<<< HEAD
import { useSingleTap } from '@/hooks/useSingleTap';
=======
import { ignoreSecondTap } from '@/hooks/useSingleTap';
>>>>>>> 5f6d25258f962ce691364b06c55af08f7e88bbea
import type { MarkedPerson, RollCall, RollCallMark } from '@/lib/api/attendance';
import { getAthleteAttendance, getRollCallPoints, getWeekPoints, groupBy, summarizeMarks } from '@/lib/attendanceReport';
import { countText, joinNames } from '@/lib/text';
import { cn } from '@/lib/utils';
import { type AttendancePerson, MissedStreaksCard, PeopleCard } from './AttendancePeople';
import { RollCallRates } from './RollCallRates';
import { getRepresentationLabel } from './representation';

const ALL = 'all';
const SELECT_ID = 'report-modality';
/** Na URL: o voltar do celular desfaz a escolha, em vez de sair da Frequência */
const MODALITY_PARAM = 'frequencia';

interface AttendanceReportProps {
  eventId: string;
  rollCalls: RollCall[];
  emptyState: ReactNode;
}

export function AttendanceReport({ eventId, rollCalls, emptyState }: AttendanceReportProps) {
  const report = useAttendanceReport(eventId, rollCalls);
  if (rollCalls.length === 0) return <>{emptyState}</>;
  return (
    <QuerySection query={report} errorMessage="Não foi possível carregar a frequência">
      {data => <Report rollCalls={rollCalls} {...data} />}
    </QuerySection>
  );
}

interface ReportProps {
  rollCalls: RollCall[];
  marks: RollCallMark[];
  people: Map<string, MarkedPerson>;
  numbers: Map<string, string>;
}

function Report({ rollCalls, marks, people, numbers }: ReportProps) {
  const [params, setParams] = useSearchParams();
  const marksByRollCall = groupBy(marks, ({ rollCallId }) => rollCallId);
  const getMarks = (ofCalls: RollCall[]) => ofCalls.flatMap(({ id }) => marksByRollCall.get(id) ?? []);
  const modalities = [...groupBy(rollCalls, ({ representation }) => representation.modalityId.toString())]
    .map(([id, calls]) => ({
      id,
      calls,
      markedCalls: calls.filter(call => marksByRollCall.has(call.id)),
      label: getRepresentationLabel(calls[0].representation),
      rate: summarizeMarks(getMarks(calls)).rate,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  const chosen = modalities.find(({ id }) => id === params.get(MODALITY_PARAM));
  const modalityId = chosen?.id ?? ALL;
  const calls = chosen?.calls ?? rollCalls;
  const showsAll = !chosen && modalities.length > 1;

  const athletes: AttendancePerson[] = getAthleteAttendance(calls, getMarks(calls))
    .map(athlete => ({ ...athlete, name: people.get(athlete.id)?.name ?? 'Pessoa sem cadastro visível', number: numbers.get(athlete.id) }))
    .sort((a, b) => b.ausente - a.ausente || a.name.localeCompare(b.name, 'pt-BR'));

  const setModalityId = (id: string) => {
    const { [MODALITY_PARAM]: _previous, ...rest } = Object.fromEntries(params);
    setParams(id === ALL ? rest : { ...rest, [MODALITY_PARAM]: id });
  };

  // O cartão tocado some da tela: quem usa teclado continua na caixa que acabou de mudar
  const openModality = (id: string) => {
    setModalityId(id);
    window.scrollTo(0, 0);
    document.getElementById(SELECT_ID)?.focus({ preventScroll: true });
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {modalities.length > 1 && (
        <div className="space-y-2 md:max-w-sm">
          <Label htmlFor={SELECT_ID}>Modalidade</Label>
          <Select value={modalityId} onValueChange={setModalityId}>
            <SelectTrigger id={SELECT_ID}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas</SelectItem>
              {modalities.map(({ id, label }) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      {athletes.length === 0 ? <StatCard title="Ninguém foi marcado nas chamadas ainda" /> : (
        <div key={modalityId} className="grid grid-cols-1 items-start gap-4 md:gap-6 lg:grid-cols-2 2xl:grid-cols-3">
          <div className="contents 2xl:col-span-2 2xl:grid 2xl:grid-cols-2 2xl:items-start 2xl:gap-6">
            <RateHero calls={calls} marks={getMarks(calls)} marksByRollCall={marksByRollCall} showsAll={showsAll} />
            <MissedStreaksCard athletes={athletes} showModality={showsAll} className={cn(!showsAll && '2xl:col-span-2')} />
            {showsAll && <ModalityRates modalities={modalities} onSelect={openModality} />}
          </div>
          <PeopleCard athletes={athletes} className={cn(showsAll && 'lg:col-span-2 2xl:col-span-1')} />
        </div>
      )}
    </div>
  );
}

interface RateHeroProps {
  calls: RollCall[];
  marks: RollCallMark[];
  marksByRollCall: Map<string, RollCallMark[]>;
  showsAll: boolean;
}

/** Chamadas de turmas diferentes não se comparam uma com a outra: aí cada coluna é uma semana */
const hasManyClasses = (calls: RollCall[]) =>
  new Set(calls.map(({ representation: { modalityId, branchId } }) => `${modalityId} ${branchId}`)).size > 1;

function RateHero({ calls, marks, marksByRollCall, showsAll }: RateHeroProps) {
  const [isListOpen, setIsListOpen] = useState(false);
  // O segundo toque de um toque duplo fecharia na mesma hora
  const tapOnce = useSingleTap();
  const markedCount = calls.filter(({ id }) => marksByRollCall.has(id)).length;
  const byWeek = hasManyClasses(calls);
  const points = (byWeek ? getWeekPoints : getRollCallPoints)(calls, marks);
  const last = points[points.length - 1];
  const previousRate = points[points.length - 2]?.rate ?? null;

  return (
    <HeroCard
      value={`${summarizeMarks(marks).rate}%`}
      label={`vieram, em ${countText(markedCount, 'chamada', 'chamadas')}`}
      note="Quem chegou atrasado conta como quem veio."
      action={calls.length > 1 && (
<<<<<<< HEAD
        <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal px-2 md:w-auto md:px-4" aria-expanded={isListOpen} onClick={() => tapOnce(() => setIsListOpen(!isListOpen))}>
=======
        <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal px-2 md:w-auto md:px-4" aria-expanded={isListOpen} onClick={() => { ignoreSecondTap(); setIsListOpen(!isListOpen); }}>
>>>>>>> 5f6d25258f962ce691364b06c55af08f7e88bbea
          Ver todas as chamadas
          <ChevronDown className={cn('ml-2 h-5 w-5 transition-transform', isListOpen && 'rotate-180')} />
        </Button>
      )}
      footer={isListOpen && <RollCallRates rollCalls={calls} marksByRollCall={marksByRollCall} showModality={showsAll} />}
    >
      <p>
        <strong className="font-semibold">
          {byWeek ? `Na última semana de chamadas vieram ${last.rate}%` : `Na última chamada vieram ${last.presente + last.atrasado} de ${last.total} (${last.rate}%)`}
        </strong>
        {previousRate === null ? '.' : previousRate === last.rate ? ', igual à anterior.' : `, contra ${previousRate}% na anterior.`}
      </p>
      {points.length > 1 && (
        <Columns
          points={points.map(({ since, until, rate }) => ({ label: byWeek ? `${since} a ${until}` : since, value: rate }))}
          label={byWeek ? 'Quantos vieram por semana' : 'Quantos vieram em cada chamada'}
          ends={byWeek ? [`desde ${points[0].since}, por semana`, `até ${last.until}`] : undefined}
          suffix="%"
          max={100}
        />
      )}
    </HeroCard>
  );
}

interface ModalityRatesProps {
  modalities: { id: string; label: string; calls: RollCall[]; markedCalls: RollCall[]; rate: number | null }[];
  onSelect: (modalityId: string) => void;
}

function ModalityRates({ modalities, onSelect }: ModalityRatesProps) {
  // Modalidade em que ninguém foi marcado vai para o fim: não dá para dizer se vieram
  const rows = [...modalities].sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101));
  const lowest = rows.filter(({ rate }) => rate === rows[0].rate).map(({ label }) => label);
  const title = rows[0].rate === 100 ? 'Ninguém faltou em nenhuma modalidade'
    : lowest.length === rows.length ? 'A presença é a mesma em todas as modalidades'
    : lowest.length === 1 ? `${lowest[0]} tem a menor presença`
    : lowest.length === 2 ? `${joinNames(lowest)} têm a menor presença`
    : `${lowest.length} modalidades têm a menor presença`;

  return (
    <StatCard title={title}>
      <StatLabel>Quantos vieram</StatLabel>
      <RankedBars
        max={100}
        initialCount={5}
        items={rows.map(({ id, label, calls, markedCalls, rate }) => ({
          id,
          name: label,
          value: rate,
          label: rate === null ? 'Sem marcações' : `${rate}%`,
          detail: rate === null
            ? countText(calls.length, 'chamada', 'chamadas')
            : `${countText(markedCalls.length, 'chamada', 'chamadas')}, a última em ${format(new Date(markedCalls[0].start), 'dd/MM')}`,
          onSelect: () => onSelect(id),
        }))}
      />
    </StatCard>
  );
}
