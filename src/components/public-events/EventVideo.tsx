import { useState } from 'react';
import { Play } from 'lucide-react';

const VIDEO_ID = 'BwFoRPHYEhg';
/** Largura da imagem cinza que o YouTube devolve quando o vídeo não existe mais */
const MISSING_THUMBNAIL_WIDTH = 120;

/** Vídeo da escola. O player do YouTube é pesado: só carrega depois do toque. */
export function EventVideo() {
  const [state, setState] = useState<'checking' | 'ready' | 'playing' | 'missing'>('checking');
  if (state === 'missing') return null;

  return (
    <section className={state === 'checking' ? 'sr-only' : 'mx-auto max-w-4xl px-4 py-12'} aria-hidden={state === 'checking'}>
      <h2 className="mb-5 font-display text-4xl font-bold leading-none text-olimpics-green-deep">A escola em vídeo</h2>
      <div className="relative aspect-video overflow-hidden rounded-md bg-olimpics-green-deep">
        {state === 'playing' ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&playsinline=1`}
            title="Escola do Esporte com Coração"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button type="button" tabIndex={state === 'ready' ? 0 : -1} onClick={() => setState('playing')} className="group absolute inset-0 h-full w-full">
            <img
              src={`https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`}
              alt=""
              onLoad={event => setState(event.currentTarget.naturalWidth > MISSING_THUMBNAIL_WIDTH ? 'ready' : 'missing')}
              onError={() => setState('missing')}
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-4 left-4 flex min-h-12 items-center gap-2 rounded-md bg-white px-4 text-base font-semibold text-olimpics-green-deep">
              <Play className="h-5 w-5 fill-current" />
              Assistir ao vídeo
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
