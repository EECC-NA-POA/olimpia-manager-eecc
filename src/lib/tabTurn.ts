/** Outra aba enviando há mais que isto: desiste, e tenta na próxima vez */
const PATIENCE_MS = 60000;
/** Sem renovar por este tempo, a aba que tinha a vez fechou ou dormiu */
const EXPIRES_MS = 10000;
const RENEW_MS = 3000;
/** Duas abas que pedem no mesmo instante: vale a última que escreveu, e as duas leem depois disto */
const CHECK_MS = 100;

/** A vez passou para outra aba no meio do trabalho */
export class LostTurnError extends Error {}

const pause = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

/** O iPhone de antes do iOS 15.4 não tem `navigator.locks`: a vez é uma chave no aparelho, que vence sozinha se a aba morrer */
async function takeStoredTurn(name: string, work: (assertTurn: () => void) => Promise<void>): Promise<void> {
  const key = `vez:${name}`;
  const tab = Math.random().toString(36).slice(2);
  const read = (): { tab: string; until: number } | null => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  };
  const hold = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ tab, until: Date.now() + EXPIRES_MS }));
      return true;
    } catch {
      return false;
    }
  };
  // O relógio do celular pode ter voltado: uma vez que ainda dura mais que o prazo não vale
  const isTaken = () => { const turn = read(); const left = turn ? turn.until - Date.now() : 0; return turn?.tab !== tab && left > 0 && left <= EXPIRES_MS; };

  const start = Date.now();
  for (;;) {
    if (!isTaken()) {
      // Sem espaço nem para isto não há como combinar com a outra aba, e a marca não pode ficar parada
      if (!hold()) return work(() => {});
      await pause(CHECK_MS);
      if (read()?.tab === tab) break;
    }
    if (Date.now() - start > PATIENCE_MS) return;
    await pause(1000);
  }
  // Aba que dormiu e perdeu a vez não a pega de volta aqui: o que ela leu do sistema já é velho
  const isMine = () => read()?.tab === tab;
  const timer = setInterval(() => { if (isMine()) hold(); }, RENEW_MS);
  try {
    await work(() => {
      if (!isMine()) throw new LostTurnError();
      hold();
    });
  } finally {
    clearInterval(timer);
    if (isMine()) localStorage.removeItem(key);
  }
}

/** Uma aba por vez: duas enviando juntas criariam a nota repetida. `assertTurn`, antes de cada gravação, para se a vez já é de outra. */
export async function takeTurn(name: string, work: (assertTurn: () => void) => Promise<void>): Promise<void> {
  if (!navigator.locks) return takeStoredTurn(name, work);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PATIENCE_MS);
  await navigator.locks.request(name, { signal: controller.signal }, () => { clearTimeout(timer); return work(() => {}); })
    .catch(error => { if (error?.name !== 'AbortError') throw error; })
    .finally(() => clearTimeout(timer));
}
