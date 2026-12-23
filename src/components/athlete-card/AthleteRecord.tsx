import type { AthleteManagement } from '@/lib/api';
import { EmailText } from '@/components/ui/email-text';
import { maskCpf } from '@/lib/masks';
import { isDependent } from './athleteText';
import { usePerson } from './hooks/usePerson';

/** O que está no cadastro da pessoa, só para consulta */
export function AthleteRecord({ athlete }: { athlete: AthleteManagement }) {
  const { email, tipo_documento, numero_documento, genero } = athlete;
  const { data: guardian } = usePerson(isDependent(athlete) ? athlete.usuario_registrador_id : null);

  const lines = [
    { label: 'E-mail', value: email || (guardian?.email && `${guardian.email} (do responsável)`) },
    { label: tipo_documento || 'Documento', value: tipo_documento === 'CPF' ? maskCpf(numero_documento) : numero_documento },
    { label: 'Gênero', value: genero },
  ].filter(({ value }) => value);

  if (lines.length === 0) return null;

  return (
    <section className="space-y-2 border-t pt-4 text-sm">
      <h3 className="text-base font-semibold">Cadastro</h3>
      <dl className="space-y-2">
        {lines.map(({ label, value }) => (
          <div key={label} className="flex gap-3">
            <dt className="w-16 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0"><EmailText text={value} /></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
