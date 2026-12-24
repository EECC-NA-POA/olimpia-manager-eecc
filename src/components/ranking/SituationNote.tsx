import { AlertTriangle, CheckCircle2, CircleSlash, ClipboardCheck, CloudOff, Hourglass, type LucideIcon, Scale } from 'lucide-react';
import type { Situation } from '@/lib/ranking';
import { cn } from '@/lib/utils';

const LOOKS: Record<Situation['kind'], { icon: LucideIcon; look: string }> = {
  late: { icon: CloudOff, look: 'border-olimpics-orange-strong bg-[#FFF1DC] text-[#6B3200]' },
  doubt: { icon: AlertTriangle, look: 'border-[#B91C1C] bg-[#FDECEC] text-[#7F1414]' },
  missing: { icon: Hourglass, look: 'border-[#3A464D] bg-[#E9EEF1] text-[#161D21]' },
  unconfirmed: { icon: ClipboardCheck, look: 'border-olimpics-orange-strong bg-[#FFF1DC] text-[#6B3200]' },
  decide: { icon: Scale, look: 'border-[#2446A0] bg-[#E8EDFB] text-[#142A66]' },
  ready: { icon: CheckCircle2, look: 'border-olimpics-green-primary bg-[#E3F4E8] text-olimpics-green-deep' },
  nobody: { icon: CircleSlash, look: 'border-[#3A464D] bg-[#E9EEF1] text-[#161D21]' },
};

/** Já dá para premiar? A mais grave em cima, as outras em letra menor */
export function SituationNote({ situations: [main, ...others] }: { situations: Situation[] }) {
  const { icon: Icon, look } = LOOKS[main.kind];
  return (
    <div role="status" className={cn('flex gap-3 rounded-xl border-l-[6px] py-2.5 pl-3 pr-4', look)}>
      <Icon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="leading-5">
          <strong className="block font-display text-[22px] leading-6">{main.title}</strong>
          {main.text}
        </p>
        {others.map(({ title, text }) => <p key={title} className="mt-1.5 text-sm"><strong>{title}.</strong> {text}</p>)}
      </div>
    </div>
  );
}
