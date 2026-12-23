import { useSendStatus } from '../LastSaved';

/** O que está aberto e se já foi enviado. Fica na tela também em celular baixo. */
export function LaunchHeader({ title, detail }: { title: string; detail: string }) {
  const status = useSendStatus();
  return (
    <div className="leading-tight">
      <p className="truncate font-display text-[22px] font-bold leading-6" aria-hidden>{title}</p>
      <p role="status" className="truncate text-sm text-gray-700 [@media(max-height:500px)]:hidden">{detail}{detail && '. '}{status}</p>
    </div>
  );
}
