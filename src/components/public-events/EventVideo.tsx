import { useState } from 'react';
import { Play } from 'lucide-react';

const VIDEO_ID = 'BwFoRPHYEhg';
/** Largura da imagem cinza que o YouTube devolve quando o vídeo não existe mais */
const MISSING_THUMBNAIL_WIDTH = 120;

/** Vídeo da escola. O player do YouTube é pesado: só carrega depois do toque. */
export function EventVideo() {
  const [state, setState] = useState<'ready' | 'playing' | 'missing'>('ready');
  if (state === 'missing') return null;

  return (
    <div className="relative aspect-video overflow-hidden rounded-md bg-white/10">
      {state === 'playing' ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&playsinline=1`}
          title="Escola do Esporte com Coração"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button type="button" onClick={() => setState('playing')} className="absolute inset-0 h-full w-full">
          <img
            src={`https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            onLoad={event => { if (event.currentTarget.naturalWidth <= MISSING_THUMBNAIL_WIDTH) setState('missing'); }}
            onError={() => setState('missing')}
            className="h-full w-full object-cover"
          />
          <span className="absolute bottom-3 left-3 flex min-h-12 items-center gap-2 rounded-md bg-white px-4 text-base font-semibold text-olimpics-green-deep">
            <Play className="h-5 w-5 fill-current" />
            Ver a escola em vídeo
          </span>
        </button>
      )}
    </div>
  );
}
