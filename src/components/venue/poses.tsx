/** As poses que a figura e a miniatura dividem: braço e perna de trás, os da frente, o tronco, a cabeça e o rabo de cavalo */
export const FLOOR_POSES = {
  /** A estrela, de cabeça para baixo. Os braços ficam escuros para a cabeça aparecer entre eles. */
  cartwheel: ['M21 22 15.500 39.500M27 21 40 33', 'M21.500 13.500 5 11.500M25.500 12.500 36.500 .5', 'M23.500 13.500 25 20', 28.5, 32.5, 'M30 35Q32 40.500 27.500 42.500'],
  /** A base aberta, um soco à frente e o outro punho na cintura */
  punch: ['M20 28 5 39.500M19 17 10 20 16.500 25Z', 'M25 28 36 29.500 35 39.500h4M25 16.500H43', 'M22.500 17.500V27', 22.5, 7, 'M20 4Q14 2 13 9'],
} as const;

/** A gola e a faixa do quimono. A borda creme faz a faixa preta aparecer em qualquer cor de sede. */
export const QUIMONO = (
  <>
    <path d="M18 13.500 22.500 21 27 13.500" stroke="#FFFDF6" strokeWidth="1.800" />
    <path d="M17.500 26H27.500" stroke="#FFFDF6" strokeWidth="5.600" />
    <path d="M17.500 26H27.500M22.500 26.500l-2.500 6M22.500 26.500l3 5.500" stroke="#1A1206" strokeWidth="2.600" />
  </>
);
