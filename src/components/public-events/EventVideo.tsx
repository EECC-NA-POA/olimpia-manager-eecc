import { useState } from 'react';
import { Play } from 'lucide-react';

/** Largura da imagem cinza que o YouTube devolve quando o vídeo não existe mais */
const MISSING_THUMBNAIL_WIDTH = 120;

/** O botão tocado some: o foco vai para o player */
const focusPlayer = (player: HTMLIFrameElement | null) => player?.focus();

interface EventVideoProps {
  /** Identificador do vídeo no YouTube */
  id: string;
  title: string;
  label: string;
}

/** Vídeo do YouTube. O player é pesado: só carrega depois do toque. */
export function EventVideo({ id, title, label }: EventVideoProps) {
  const [state, setState] = useState<'ready' | 'playing' | 'missing'>('ready');
  if (state === 'missing') return null;

  return (
    <div className="relative aspect-video overflow-hidden rounded-md bg-olimpics-green-secondary">
      {state === 'playing' ? (
        <iframe
          ref={focusPlayer}
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`}
          title={title}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button type="button" onClick={() => setState('playing')} className="absolute inset-0 h-full w-full">
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            onLoad={event => { if (event.currentTarget.naturalWidth <= MISSING_THUMBNAIL_WIDTH) setState('missing'); }}
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-3 left-3 flex min-h-12 items-center gap-2 rounded-md bg-white px-4 text-base font-semibold text-olimpics-green-deep">
            <Play className="h-5 w-5 shrink-0 fill-current" />
            {label}
          </span>
        </button>
      )}
    </div>
  );
}
