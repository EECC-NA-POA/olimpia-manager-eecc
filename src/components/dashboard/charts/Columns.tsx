import { cn } from '@/lib/utils';
import { t } from '@/i18n/t';

interface ColumnsProps {
  /** Da mais antiga para a mais nova. `value` nulo = não houve nada para contar: a coluna fica vazia, sem "0" */
  points: { label: string; value: number | null }[];
  /** O que as colunas contam. Lido no lugar do desenho por quem usa leitor de tela */
  label: string;
  /** Embaixo da primeira e da última. Sem ele, cada coluna leva o próprio `label` */
  ends?: [string, string];
  suffix?: string;
  max?: number;
  /** A última coluna é a que o texto em cima comenta */
  highlightLast?: boolean;
}

/** Colunas com o número em cima de cada uma: não precisam de eixo nem de toque para serem lidas */
export function Columns({ points, label, ends, suffix = '', max, highlightLast = true }: ColumnsProps) {
  const full = max ?? Math.max(1, ...points.map(({ value }) => value ?? 0));
  const texts = points.map(point => `${point.label}: ${point.value === null ? t('nada') : `${point.value}${suffix}`}`);

  return (
    <div className="mt-4">
      <div role="img" aria-label={`${label}. ${texts.join('; ')}`} className="flex h-28 items-end gap-0.5 border-b lg:h-36 2xl:h-52">
        {points.map(({ value }, index) => {
          const isLast = highlightLast && index === points.length - 1;
          return (
            <div key={index} title={texts[index]} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              <span className={cn('text-xs leading-5 tabular-nums', isLast ? 'font-semibold' : 'text-muted-foreground')}>
                {/* Em 320 px, um "100%" encosta no outro: só a última coluna leva o sinal */}
                {value !== null && <>{value}<span className={cn(!isLast && 'max-[359px]:hidden')}>{suffix}</span></>}
              </span>
              <div
                className={cn('w-[82%] max-w-6 rounded-t', isLast ? 'bg-primary' : 'bg-primary/40 md:group-hover:bg-primary/60')}
                style={{ height: `calc((100% - 20px) * ${(value ?? 0) / full})` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted-foreground" aria-hidden>
        {ends
          ? ends.map(text => <span key={text}>{text}</span>)
          : points.map((point, index) => <span key={index} className="flex-1 text-center">{point.label}</span>)}
      </div>
    </div>
  );
}
