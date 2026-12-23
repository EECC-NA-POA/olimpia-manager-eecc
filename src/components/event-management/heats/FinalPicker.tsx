import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { PersonChecklist } from '@/components/dashboard/components/PersonChecklist';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getHeatNumbers, getHeatRunners, isDone, type Runner, suggestFinal } from '@/lib/heats';
import { FINAL_HEAT, getTimeField, parseTime } from '@/lib/scoring';
import { isSwimming } from '@/lib/templates/race';
import type { CampoModelo } from '@/types/dynamicScoring';
import { describePlace, type HeatPerson } from './heatText';
import { getResultText } from './RunnerList';

interface FinalPickerProps {
  name: string;
  fields: CampoModelo[];
  runners: Runner[];
  size: number;
  usesLanes: boolean;
  byId: Map<string, HeatPerson>;
  isSaving: boolean;
  /** Do melhor tempo para o pior */
  onPick: (ids: string[]) => void;
  onClose: () => void;
}

const join = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;

/** Quem corre a final. Já vem marcado quando todas as baterias têm resultado. */
export function FinalPicker({ name, fields, runners, size, usesLanes, byId, isSaving, onPick, onClose }: FinalPickerProps) {
  const field = getTimeField(fields);
  const getTime = (runner: Runner) => {
    const saved = field && runner.score?.values[field.chave_campo];
    return saved ? parseTime(saved.text) : null;
  };
  const regular = runners.filter(({ heat }) => heat !== FINAL_HEAT);
  const waiting = getHeatNumbers(regular).filter(heat => getHeatRunners(regular, heat).some(runner => !isDone(runner)));
  const usesWinners = !isSwimming(name);
  const { ids: suggested, tied } = suggestFinal({ runners: regular, size, usesWinners, getTime: score => getTime({ id: '', heat: null, lane: null, score }) });
  const current = runners.filter(({ heat }) => heat === FINAL_HEAT).map(({ id }) => id);
  const [selected, setSelected] = useState(current.length > 0 ? current : waiting.length > 0 ? [] : suggested);

  const candidates = regular
    .flatMap(runner => {
      const time = getTime(runner);
      return time === null ? [] : [{ runner, time }];
    })
    .sort((a, b) => a.time - b.time);
  const getName = (id: string) => byId.get(id)?.name ?? 'Nome não carregado';
  const winnerCount = getHeatNumbers(regular).length;
  const rule = usesWinners && winnerCount <= size
    ? `1º de cada bateria${size > winnerCount ? ` e os ${size - winnerCount === 1 ? 'melhor tempo' : `${size - winnerCount} melhores tempos`}` : ''}`
    : 'melhores tempos de todas as baterias';
  const isTooMany = usesLanes && selected.length > size;

  return (
    <Dialog open onOpenChange={open => { if (!open && !isSaving) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Quem corre a final?</DialogTitle>
          <DialogDescription>
            {waiting.length > 0 && current.length === 0
              ? `Falta resultado ${waiting.length === 1 ? `da bateria ${waiting[0]}` : `das baterias ${join(waiting.map(String))}`}. Por isso ninguém veio marcado.`
              : current.length > 0 ? 'Marque ou desmarque quem muda.' : `Já marcamos: ${rule}.`}
          </DialogDescription>
        </DialogHeader>
        {tied.length > 0 && waiting.length === 0 && current.length === 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {join(tied.map(getName))} fizeram o mesmo tempo. Só {size - suggested.length === 1 ? 'cabe 1' : `cabem ${size - suggested.length}`}: escolha quem vai.
          </p>
        )}
        {candidates.length === 0 ? <p className="py-6 text-center">Ainda não há nenhum tempo lançado.</p> : (
          <PersonChecklist
            people={candidates.map(({ runner }) => ({
              id: runner.id,
              name: getName(runner.id),
              badge: <span className="block"><strong>{getResultText(fields, runner)}</strong>, {describePlace(runner)}</span>,
            }))}
            selectedIds={selected}
            onChange={setSelected}
          />
        )}
        <div className="sticky -bottom-4 -mb-4 bg-background py-3 sm:-bottom-6 sm:-mb-6">
          <Button
            size="lg"
            className="w-full text-base"
            disabled={selected.length === 0 || isTooMany || isSaving}
            onClick={() => onPick(candidates.filter(({ runner }) => selected.includes(runner.id)).map(({ runner }) => runner.id))}
          >
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isTooMany ? `Só cabem ${size}: tire ${selected.length - size}` : selected.length === 0 ? 'Marque quem vai' : `Montar a final com ${selected.length}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
