import { createPortal } from 'react-dom';
import { useActiveEvent } from '@/hooks/useActiveEvent';
import { formatDocument, formatPhone } from '@/lib/masks';
import { countEnrolled, type ModalityGroup } from '../utils/enrollmentUtils';
import { showDate } from '@/i18n/format';
import { bit, t } from '@/i18n/t';

const PRINT_CSS = `
.print-list { display: none; }
@media print {
  @page { size: A4; margin: 14mm; }
  body > *:not(.print-list) { display: none !important; }
  .print-list { display: block; font-size: 11px; line-height: 1.35; color: #000; }
  .print-list h1 { font-size: 18px; font-weight: 700; }
  .print-list p { margin: 2px 0 14px; }
  .print-list table { width: 100%; margin-bottom: 16px; table-layout: fixed; border-collapse: collapse; }
  .print-list th, .print-list td { padding: 3px 6px; border-bottom: 1px solid #ccc; text-align: left; overflow-wrap: anywhere; }
  .print-list tr, .print-list thead { break-inside: avoid; }
  .print-list thead { break-after: avoid; }
  .print-list .modality { padding: 6px 0; font-size: 14px; }
  .print-list .branch { break-after: avoid; background: #f1f1f1; }
}`;

/** A lista no papel. Fica presa no body: dentro da tela, o menu e as caixas estragavam as quebras de página. */
export function PrintableEnrollments({ groups }: { groups: ModalityGroup[] }) {
  const { activeEvent } = useActiveEvent();
  const total = groups.reduce((sum, group) => sum + group.total, 0);

  return createPortal(
    <div className="print-list">
      <style>{PRINT_CSS}</style>
      <h1>{t('Inscrições confirmadas')}</h1>
      <p>{t`${activeEvent?.nome}. ${total === 1 ? bit`1 inscrição` : bit`${total} inscrições`}, em ${showDate(new Date(), 'dd/MM/yyyy')}.`}</p>
      {groups.map(({ modality, total: count, branches }) => (
        <table key={modality}>
          <colgroup><col style={{ width: '33%' }} /><col style={{ width: '18%' }} /><col style={{ width: '16%' }} /><col /></colgroup>
          {/* Dentro do thead, o nome da modalidade se repete em cada folha */}
          <thead>
            <tr><th className="modality" colSpan={4}>{modality}: {countEnrolled(count)}</th></tr>
            <tr><th>{t('Nome')}</th><th>{t('Documento')}</th><th>{t('Telefone')}</th><th>{t('E-mail')}</th></tr>
          </thead>
          {branches.map(({ name, people }) => (
            <tbody key={name}>
              <tr className="branch"><th colSpan={4}>{name} ({people.length})</th></tr>
              {people.map(person => (
                <tr key={person.id}>
                  <td>{person.nome_atleta}</td>
                  <td>{formatDocument(person.tipo_documento, person.numero_documento)}</td>
                  <td>{formatPhone(person.telefone)}</td>
                  <td>{person.email}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      ))}
    </div>,
    document.body
  );
}
