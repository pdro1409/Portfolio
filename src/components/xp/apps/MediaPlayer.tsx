import type { Locale } from "../../../data/content";
import { getSocialText } from "./socialText";

/**
 * Id do vídeo do YouTube que toca no Media Player (o trecho depois de
 * "watch?v=" no link). Vazio, o player mostra que não há mídia.
 */
export const YOUTUBE_ID = "6o-ppv72CkI";

/** Windows Media Player com o vídeo, servido pelo domínio sem cookies. */
export function MediaPlayer({ locale }: { locale: Locale }) {
  const t = getSocialText(locale).wmp;

  return (
    <div className="wmp">
      <nav className="wmp-tabs" aria-hidden="true">
        <span data-active="true">{t.nowPlaying}</span>
        <span>{t.library}</span>
      </nav>
      <div className="wmp-screen">
        {YOUTUBE_ID ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}?autoplay=1&rel=0`}
            title={t.nowPlaying}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div className="wmp-empty">
            <img src="/xp/icons/wmp.png" alt="" />
            <p>{t.noMedia}</p>
            <small>{t.noMediaHint}</small>
          </div>
        )}
      </div>
    </div>
  );
}
