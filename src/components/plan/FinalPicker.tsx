import { useState } from 'react';
import { PersonChecklist } from '@/components/dashboard/components/PersonChecklist';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Score } from '@/lib/api/scores';
import { getHeatNumbers, getHeatRunners, isDone, isFinal, placeFinalists, suggestFinal } from '@/lib/heats';
import { joinNames } from '@/lib/text';
import { describePlace, getPlanText } from '@/lib/planText';
import { getHeatSettings, getResultText, getTimeField, parseTime } from '@/lib/scoring';
import { isSwimming } from '@/lib/templates/race';
import type { FinalPickerProps } from './board';
import { bit, t } from '@/i18n/t';

/** Quem faz a final. Já vem marcado quando todas as baterias têm resultado. */
export function FinalPicker({ modality, fields, entrants, runners, size, onPick, onClose }: FinalPickerProps) {
  const field = getTimeField(fields);
  const getTime = (score?: Score) => {
    const saved = field && score?.values[field.chave_campo];
    return saved ? parseTime(saved.text) : null;
  };
  const regular = runners.filter(runner => !isFinal(runner));
  const heats = getHeatNumbers(regular);
  const waiting = heats.filter(heat => getHeatRunners(regular, heat).some(runner => !isDone(runner)));
  const usesWinners = !isSwimming(modality.nome);
  const { ids: suggested, tied } = suggestFinal({ runners: regular, size, usesWinners, getTime });
  const current = runners.filter(isFinal).map(({ id }) => id);
  const [selected, setSelected] = useState(current.length > 0 ? current : waiting.length > 0 ? [] : suggested);

  const candidates = regular
    .flatMap(runner => {
      const time = getTime(runner.score);
      return time === null ? [] : [{ runner, time }];
    })
    .sort((a, b) => a.time - b.time);
  const getName = (id: string) => entrants.find(entrant => entrant.id === id)?.name ?? t('Nome não carregado');
  const others = size - heats.length;
  const rule = usesWinners && others >= 0
    ? t`1º de cada bateria${others > 0 ? bit` e ${others === 1 ? bit`o melhor tempo` : bit`os ${others} melhores tempos`} entre os outros` : bit``}`
    : t('melhores tempos de todas as baterias');
  const usesLanes = getHeatSettings(fields).lanes > 0;
  const isTooMany = usesLanes && selected.length > size;

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      {/* Com o foco na busca, o teclado do celular abriria por cima da lista */}
      <DialogContent className="max-w-lg" onOpenAutoFocus={event => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}>
        <DialogHeader>
          <DialogTitle>{t('Quem faz a final?')}</DialogTitle>
          <DialogDescription>
            {waiting.length > 0 && current.length === 0
              ? t`Falta resultado ${waiting.length === 1 ? bit`da bateria ${waiting[0]}` : bit`das baterias ${joinNames(waiting.map(String))}`}. Por isso ninguém veio marcado.`
              : current.length > 0 ? t('Marque ou desmarque quem muda.') : t`Já marcamos: ${rule}.`}
          </DialogDescription>
        </DialogHeader>
        {tied.length > 0 && waiting.length === 0 && current.length === 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            {t`${joinNames(tied.map(getName))} fizeram o mesmo tempo. Só ${size - suggested.length === 1 ? bit`cabe 1` : bit`cabem ${size - suggested.length}`}: escolha quem vai.`}
          </p>
        )}
        {candidates.length === 0 ? <p className="py-6 text-center">{t('Ainda não há nenhum tempo lançado.')}</p> : (
          <PersonChecklist
            people={candidates.map(({ runner }) => ({
              id: runner.id,
              name: getName(runner.id),
              badge: <span className="block"><strong>{getResultText(fields, runner.score!.values)}</strong>, {describePlace(getPlanText(fields), runner, 2)}</span>,
            }))}
            selectedIds={selected}
            onChange={setSelected}
          />
        )}
        <div className="sticky -bottom-6 -mx-6 -mb-6 border-t bg-background px-6 pb-6 pt-3">
          <Button
            size="lg"
            className="w-full text-base disabled:bg-muted disabled:text-foreground disabled:opacity-100"
            disabled={selected.length === 0 || isTooMany}
            onClick={() => onPick(placeFinalists(candidates.filter(({ runner }) => selected.includes(runner.id)).map(({ runner }) => runner.id), size, usesLanes))}
          >
            {isTooMany ? t`Só cabem ${size}: tire ${selected.length - size}` : selected.length === 0 ? t('Marque quem vai') : t`Montar a final com ${selected.length}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
