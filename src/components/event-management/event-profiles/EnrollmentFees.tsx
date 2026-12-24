import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmailText } from '@/components/ui/email-text';
import { RowBox } from '@/components/ui/row-box';
import { AnswerRow } from '@/components/ui/row-list';
import { useSingleTap } from '@/hooks/useSingleTap';
import { formatDateOnly } from '@/lib/dates';
import { formatPhone } from '@/lib/masks';
import { getPixCodeAmount } from '@/lib/pix';
import { formatToCurrency } from '@/utils/formatters';
import { FeeAnswerDialog, type FeeQuestionId, isCodeOutdated } from './FeeAnswerDialog';
import type { Profile } from './types';
import { useSaveFee } from './useSaveFee';
import { bit, t, tSaved } from '@/i18n/t';

/** Quanto custa e como se paga, para quem compete e para quem assiste */
export const EnrollmentFees = ({ eventId, profiles }: { eventId: string; profiles: Profile[] }) => (
  <section aria-labelledby="quem-se-inscreve" className="space-y-3">
    <h2 id="quem-se-inscreve" className="font-display text-2xl font-bold leading-tight">{t('Quem pode se inscrever')}</h2>
    {profiles.length === 0 && (
      <p className="text-base font-medium text-olimpics-orange-strong">{t('Ninguém ainda: adicione embaixo o papel de quem compete e o de quem assiste.')}</p>
    )}
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      {profiles.map(profile => <FeeCard key={profile.id} eventId={eventId} profile={profile} />)}
    </div>
  </section>
);

function FeeCard({ eventId, profile }: { eventId: string; profile: Profile }) {
  const [questionId, setQuestionId] = useState<FeeQuestionId | null>(null);
  const { fee } = profile;
  const isAthlete = profile.perfis_tipo.codigo === 'ATL';
  const purpose = isAthlete ? t('para competir') : t('para assistir');
  const removeOldCode = useSaveFee<void>(eventId, profile, () => ({ qr_code_codigo: null, qr_code_image: null }), t('Código antigo tirado'));
  const tapOnce = useSingleTap();
  const codeAmount = getPixCodeAmount(fee?.qr_code_codigo ?? '');

  return (
    <article className="overflow-hidden rounded-xl border bg-card">
      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base"><strong>{tSaved(profile.nome)}</strong>, {purpose}</h3>
            <p className="font-display text-[40px] font-bold leading-tight text-primary">
              {!fee ? t('Sem valor') : fee.isento ? t('Gratuito') : formatToCurrency(fee.valor)}
            </p>
          </div>
          {fee && <Button variant="outline" onClick={() => setQuestionId('amount')}>{t('Mudar')}<span className="sr-only"> {t`o valor ${purpose}`}</span></Button>}
        </div>
        {!fee && (
          <>
            <p className="text-base font-medium text-olimpics-orange-strong">
              {t`Sem valor definido, ninguém consegue se inscrever ${purpose}.`}
            </p>
            <Button className="w-full" onClick={() => setQuestionId('amount')}>{t('Definir o valor')}</Button>
          </>
        )}
        {fee && !fee.isento && codeAmount !== null && isCodeOutdated(fee, fee.valor) && (
          <div className="space-y-3 rounded-lg border border-olimpics-orange-primary bg-olimpics-orange-primary/10 p-3">
            <p className="text-base">
              {t`O código PIX é de ${formatToCurrency(codeAmount)} e a taxa é ${formatToCurrency(fee.valor)}. ${fee.pix_key ? bit`A pessoa está vendo só a chave.` : bit`A pessoa está sem ter como pagar.`}`}
            </p>
            <Button variant="outline" className="w-full bg-background" disabled={removeOldCode.isPending} onClick={() => tapOnce(() => removeOldCode.mutate())}>
              {removeOldCode.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('Tirar o código antigo')}
            </Button>
          </div>
        )}
      </div>
      {fee && !fee.isento && (
        <div className="border-t [&_ul]:rounded-none [&_ul]:border-0">
          <RowBox>
            <AnswerRow label={t('Chave PIX')} value={fee.pix_key && <EmailText text={fee.pix_key} />} onEdit={() => setQuestionId('pix')} />
            <AnswerRow
              label={t('Quem responde')}
              value={[fee.contato_nome, formatPhone(fee.contato_telefone)].filter(Boolean).join('\n')}
              onEdit={() => setQuestionId('contact')}
            />
            <AnswerRow label={t('Link do comprovante')} value={fee.link_formulario} onEdit={() => setQuestionId('form')} />
            <AnswerRow label={t('Pagar até')} value={formatDateOnly(fee.data_limite_inscricao) || t('Sem prazo')} onEdit={() => setQuestionId('deadline')} />
          </RowBox>
        </div>
      )}
      {questionId && (
        <FeeAnswerDialog
          eventId={eventId}
          profile={profile}
          isAthlete={isAthlete}
          questionId={questionId}
          onClose={() => setQuestionId(null)}
        />
      )}
    </article>
  );
}
