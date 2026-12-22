import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { EmptyState } from '@/components/dashboard/components/EmptyState';
import { QuerySection } from '@/components/dashboard/components/QuerySection';
import { SearchInput } from '@/components/dashboard/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAttendanceReport } from '@/hooks/useAttendance';
import type { AttendanceStatus, RollCall, RollCallMark } from '@/lib/api/attendance';
import { type AthleteAttendance, type Attendance, getAthleteAttendance, groupBy, summarizeMarks } from '@/lib/attendanceReport';
import { matchesSearch } from '@/lib/text';
import { cn } from '@/lib/utils';
import { getRepresentationLabel } from './representation';

const ROLL_CALL_STEP = 5;
const ATHLETE_STEP = 20;
const SEARCH_FROM = 8;

const STATUS: Record<AttendanceStatus, { label: string; className: string }> = {
  presente: { label: 'Presente', className: 'text-green-800' },
  atrasado: { label: 'Atrasado', className: 'text-amber-800' },
  ausente: { label: 'Ausente', className: 'text-red-700' },
};

export function AttendanceReport({ eventId, rollCalls }: { eventId: string; rollCalls: RollCall[] }) {
  const report = useAttendanceReport(eventId, rollCalls);

  if (rollCalls.length === 0) {
    return <EmptyState title="Nenhuma chamada ainda" description="A frequência aparece aqui depois da primeira chamada feita pelos monitores." />;
  }
  return (
    <QuerySection query={report} errorMessage="Não foi possível carregar a frequência">
      {({ marks, names, numbers }) => <Report rollCalls={rollCalls} marks={marks} names={names} numbers={numbers} />}
    </QuerySection>
  );
}

interface ReportProps {
  rollCalls: RollCall[];
  marks: RollCallMark[];
  names: Map<string, string>;
  numbers: Map<string, string>;
}

function Report({ rollCalls, marks, names, numbers }: ReportProps) {
  const [modalityId, setModalityId] = useState('all');
  const byModality = [...groupBy(rollCalls, ({ representation }) => representation.modalityId.toString())]
    .map(([id, calls]) => ({ id, calls, label: getRepresentationLabel(calls[0].representation) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  const marksByRollCall = groupBy(marks, ({ rollCallId }) => rollCallId);
  const getMarks = (calls: RollCall[]) => calls.flatMap(({ id }) => marksByRollCall.get(id) ?? []);

  const calls = byModality.find(({ id }) => id === modalityId)?.calls ?? rollCalls;
  const callMarks = getMarks(calls);

  return (
    <div className="space-y-6">
      {byModality.length > 1 && (
        <div className="space-y-2 sm:max-w-xs">
          <Label htmlFor="report-modality">Modalidade</Label>
          <Select value={modalityId} onValueChange={setModalityId}>
            <SelectTrigger id="report-modality"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {byModality.map(({ id, label }) => <SelectItem key={id} value={id}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <section className="rounded-xl border bg-card p-4">
        <RateRow title={calls.length === 1 ? '1 chamada' : `${calls.length} chamadas`} attendance={summarizeMarks(callMarks)} />
        <p className="mt-3 text-sm text-muted-foreground">Quem chegou atrasado conta como quem veio.</p>
      </section>

      {modalityId === 'all' && byModality.length > 1 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Por modalidade</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {byModality.map(modality => (
              <li key={modality.id} className="p-4">
                <RateRow title={modality.label} attendance={summarizeMarks(getMarks(modality.calls))} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <RollCallRates key={`calls-${modalityId}`} rollCalls={calls} marksByRollCall={marksByRollCall} showModality={modalityId === 'all' && byModality.length > 1} />
      <AthleteRates key={`athletes-${modalityId}`} athletes={getAthleteAttendance(calls, callMarks)} names={names} numbers={numbers} />
    </div>
  );
}

function RateRow({ title, attendance }: { title: string; attendance: Attendance }) {
  const { presente, atrasado, ausente, rate } = attendance;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-words font-medium">{title}</p>
        <p className="shrink-0 font-bold">{rate === null ? 'Sem marcações' : `${rate}% vieram`}</p>
      </div>
      {rate !== null && (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-green-700" style={{ width: `${rate}%` }} />
          </div>
          <p className="text-sm text-muted-foreground">Presentes: {presente}, atrasados: {atrasado}, ausentes: {ausente}</p>
        </>
      )}
    </div>
  );
}

interface RollCallRatesProps {
  rollCalls: RollCall[];
  marksByRollCall: Map<string, RollCallMark[]>;
  showModality: boolean;
}

function RollCallRates({ rollCalls, marksByRollCall, showModality }: RollCallRatesProps) {
  const [visibleCount, setVisibleCount] = useState(ROLL_CALL_STEP);
  const hiddenCount = rollCalls.length - visibleCount;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Por chamada</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {rollCalls.slice(0, visibleCount).map(({ id, start, representation }) => (
          <li key={id} className="p-4">
            <RateRow
              title={[format(new Date(start), 'dd/MM/yyyy'), showModality && getRepresentationLabel(representation)].filter(Boolean).join(', ')}
              attendance={summarizeMarks(marksByRollCall.get(id) ?? [])}
            />
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && <Button variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + 20)}>Mostrar mais ({hiddenCount})</Button>}
    </section>
  );
}

interface AthleteRatesProps {
  athletes: AthleteAttendance[];
  names: Map<string, string>;
  numbers: Map<string, string>;
}

function AthleteRates({ athletes, names, numbers }: AthleteRatesProps) {
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(ATHLETE_STEP);
  const [openId, setOpenId] = useState<string | null>(null);

  const people = athletes.map(athlete => ({ ...athlete, name: names.get(athlete.id) ?? 'Pessoa sem cadastro visível', number: numbers.get(athlete.id) }));
  const found = people.filter(({ name, number }) => matchesSearch(name, search) || number === search.trim());
  const hiddenCount = found.length - visibleCount;
  if (people.length === 0) return null;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Por atleta</h2>
        <p className="text-sm text-muted-foreground">Quem mais faltou aparece primeiro. Toque no nome para ver cada chamada.</p>
      </div>
      {people.length > SEARCH_FROM && <SearchInput label="Buscar por nome ou número" value={search} onChange={value => { setSearch(value); setVisibleCount(ATHLETE_STEP); }} />}
      {found.length === 0 ? <p className="py-6 text-center text-muted-foreground">Ninguém encontrado com este nome ou número.</p> : (
        <ul className="divide-y rounded-xl border bg-card">
          {found.slice(0, visibleCount).map(({ id, name, number, rate, presente, atrasado, total, history }) => {
            const isOpen = openId === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : id)}
                  className="flex min-h-[var(--tap-field)] w-full items-center gap-3 px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-medium">{name}</span>
                    <span className="block text-sm text-muted-foreground">{number && `Nº ${number}, `}veio em {presente + atrasado} de {total}</span>
                  </span>
                  <span className="shrink-0 font-bold">{rate}%</span>
                  <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <ul className="space-y-2 bg-muted/40 px-4 py-3">
                    {history.map(({ rollCall, status }) => (
                      <li key={rollCall.id} className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 break-words">{format(new Date(rollCall.start), 'dd/MM/yyyy')}, {getRepresentationLabel(rollCall.representation)}</span>
                        <span className={cn('shrink-0 font-semibold', STATUS[status].className)}>{STATUS[status].label}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {hiddenCount > 0 && <Button variant="outline" className="w-full" onClick={() => setVisibleCount(visibleCount + ATHLETE_STEP)}>Mostrar mais ({hiddenCount})</Button>}
    </section>
  );
}
