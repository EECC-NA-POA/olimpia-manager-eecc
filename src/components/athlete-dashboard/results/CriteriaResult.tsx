import { JudgesTable } from '@/components/venue/JudgesTable';
import { PAIR, StageScene } from '@/components/venue/StageScene';
import { formatSaved } from '@/lib/scoring';
import { getModalityVenue } from '@/lib/scoringTemplates';
import type { CriteriaVenue } from '@/lib/venues';
import { isWorkVenue } from '@/lib/venues/criteria';
import { describeSituation, describeVotes, getCriteria, getPanelScore, type PanelScore, type Vote } from '@/lib/votes';
import type { CampoModelo } from '@/types/dynamicScoring';
import type { ResultArtProps } from './resultArt';
import { ResultStatus } from './ResultStatus';
import { rich, t, tSaved } from '@/i18n/t';

/** A nota de cada jurado, sem dizer quem é, e a média quando todos já deram. Nunca a colocação. */
export function CriteriaResult({ modality, fields, scores, isWoman, isFinished }: ResultArtProps) {
  const place = getModalityVenue(modality, fields) as CriteriaVenue | null;
  const panel = getPanelScore(scores, fields);
  const { votes, average, situation, isConfirmed } = panel;
  const isTeam = scores.some(({ teamId }) => teamId !== null);
  // Uma folha passada duas vezes: enquanto a organização não acerta, não dá para saber qual vale
  const isRepeated = panel.panel !== null && votes.length > panel.panel;
  const showsVotes = !situation && !isRepeated && votes.length > 0;

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl">
        <StageScene place={place} cast={isTeam ? PAIR : [{ color: 3, isWoman: isWoman ?? modality.id % 2 === 0 }]} />
        {showsVotes && <JudgesTable label={t('Nota de cada jurado')} seats={Array.from({ length: panel.panel ?? votes.length }, (_, index) => ({ mark: votes[index]?.total.text }))} />}
      </div>
      {situation ? <p className="font-display text-[28px] font-bold leading-8">{describeSituation(situation, isWorkVenue(place))}</p>
        : isRepeated || votes.length === 0 ? <p>{t('A organização está conferindo as notas dos jurados.')}</p>
        : average ? <Average {...panel} />
        : <p>{rich`${<strong>{describeVotes(panel)}.</strong>} A média aparece quando todos derem.`}</p>}
      {showsVotes && <VoteTable votes={votes} criteria={getCriteria(fields)?.parts ?? []} />}
      <ResultStatus isConfirmed={isConfirmed} isFinished={isFinished} />
    </div>
  );
}

const Average = ({ average, votes: { length } }: PanelScore) => (
  <p className="flex items-baseline gap-3">
    <span className="sr-only">{t('Nota')}</span>
    <strong className="font-display text-[56px] font-bold leading-none tabular-nums text-olimpics-green-deep">{average!.text}</strong>
    <span>{length === 1 ? t('nota de 1 jurado') : t`média de ${length} jurados`}</span>
  </p>
);

/** Critério por critério, uma coluna por jurado na mesma ordem da mesa */
const VoteTable = ({ votes, criteria }: { votes: Vote[]; criteria: CampoModelo[] }) => (
  <table className="w-full text-left">
    <thead>
      <tr className="border-b">
        <th className="py-1.5 text-sm font-medium text-gray-700">{t('Critério')}</th>
        {votes.map((_, index) => <th key={index} className="w-11 py-1.5 text-center text-sm font-medium text-gray-700"><span className="sr-only">{t('Jurado')} </span>{index + 1}</th>)}
      </tr>
    </thead>
    <tbody>
      {criteria.map(field => (
        <tr key={field.id} className="border-b last:border-0">
          <th className="py-1.5 pr-2 font-normal leading-5">{tSaved(field.rotulo_campo)}{(field.metadados?.peso ?? 1) > 1 && <span className="block text-sm text-gray-700">{t('vale o dobro')}</span>}</th>
          {votes.map(({ marks }, index) => <td key={index} className="w-11 text-center font-display text-[22px] font-bold tabular-nums">{marks[field.chave_campo] ? formatSaved(field, marks[field.chave_campo].text) : '-'}</td>)}
        </tr>
      ))}
    </tbody>
  </table>
);
