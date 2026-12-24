// Abre o site sem internet. Só cuida das páginas e dos arquivos do próprio site: dados e gravações passam direto.
// Quem liga e desliga é src/lib/siteOffline.ts. Nunca apagar este arquivo do projeto: quem já o tem continuaria com o antigo.
// O build não converte o que está em public/: escrever só o que o iOS 15 entende.
const PAGE = 'olimpia-pagina', FILES = 'olimpia-arquivos', FILE_LIST = '/assets/arquivos.json';
const PATIENCE_MS = 4_000, NEW_VERSION_PATIENCE_MS = 30_000;
/** A cópia em andamento, e quando um arquivo da versão aberta sumiu do servidor */
let keeping = null, missingAt = 0;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(Promise.all([self.clients.claim(), self.registration.navigationPreload?.enable()])));
self.addEventListener('message', event => {
  if (event.data?.keep) event.waitUntil(keepOnce(event.data.keep).catch(() => {}));
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (!/\.\w+$/.test(pathname)) event.respondWith(openPage(event));
  } else if (pathname.startsWith('/assets/') && pathname !== FILE_LIST) event.respondWith(getFile(event));
});

const read = (name, url) => caches.open(name).then(cache => cache.match(url, { ignoreVary: true })).catch(() => undefined);
const isHtml = response => (response.headers.get('content-type') ?? '').includes('text/html');
/** O arquivo principal diz qual é a versão da página */
const getMainFile = html => /src="\/(assets\/[^"]+\.js)"/.exec(html)?.[1];
/** Duas abas, ou a abertura e a página, não baixam a mesma coisa duas vezes */
const keepOnce = (openFiles, page) => keeping ??= keep(openFiles, page).finally(() => { keeping = null; });

/** Internet primeiro. A versão nova só abre se chegou inteira a tempo: pela metade, a tela ficaria em branco. */
async function openPage(event) {
  const network = Promise.resolve(event.preloadResponse).then(response => response || fetch(event.request));
  network.catch(() => {});
  const kept = await read(PAGE, '/');
  if (!kept) return network;
  const whole = network.then(async response => {
    // Redirecionamento ou conferência de segurança: passa como veio
    if (!response.ok || !isHtml(response)) return response;
    const next = getMainFile(await response.clone().text()), current = getMainFile(await kept.clone().text());
    return next === current || await keepOnce([], response.clone()) === next ? response : null;
  }).catch(() => null);
  event.waitUntil(whole);
  const patience = Date.now() - missingAt < 60_000 ? NEW_VERSION_PATIENCE_MS : PATIENCE_MS;
  const response = await Promise.race([whole, new Promise(resolve => setTimeout(resolve, patience))]);
  return response && response.status < 500 ? response : kept;
}

/** O nome do arquivo muda a cada versão: o guardado nunca está velho */
async function getFile(event) {
  const { url } = event.request;
  const kept = await read(FILES, url);
  if (kept) return kept;
  const response = await fetch(event.request);
  if (response.status === 404 || isHtml(response)) missingAt = Date.now();
  else if (response.ok) {
    const copy = response.clone();
    event.waitUntil(caches.open(FILES).then(cache => cache.put(url, copy)).catch(() => {}));
  }
  return response;
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok || response.redirected || isHtml(response)) throw new Error(url);
  return response;
}

/** "/assets/Scores-Ab12Cd34.js" → "Scores": a mesma tela em qualquer versão */
const getName = file => file.replace(/^.*\/|-[\w-]{8}\.\w+$/g, '');

/** Guarda a página e todos os arquivos das telas que esta pessoa usa. Inteira ou nada: a página entra por último. */
async function keep(openFiles, page) {
  page ??= await fetch('/', { cache: 'no-store' });
  const main = getMainFile(await page.clone().text());
  if (!page.ok || page.redirected || !main) return;
  const list = await (await download(`${FILE_LIST}?v=${main}`)).json();
  if (list['index.html']?.file !== main) return;

  const cache = await caches.open(FILES);
  const kept = (await cache.keys()).map(({ url }) => new URL(url).pathname);
  // O App vem à parte do arquivo principal, e sem ele nada abre
  const used = new Set([...openFiles, ...kept].map(getName)).add('App');
  const listFiles = ({ file, css = [], assets = [] }) => [file, ...css, ...assets].map(name => `/${name}`);
  const wanted = new Set();
  const add = item => {
    if (wanted.has(`/${item.file}`)) return;
    listFiles(item).forEach(name => wanted.add(name));
    (item.imports ?? []).forEach(key => add(list[key]));
  };
  Object.values(list).filter(({ file }) => file === main || (file.endsWith('.js') && used.has(getName(file)))).forEach(add);

  const missing = [...wanted].filter(name => !kept.includes(name));
  const work = async () => {
    for (let name = missing.shift(); name; name = missing.shift()) if (!await cache.match(name)) await cache.put(name, await download(name));
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(work));
  await (await caches.open(PAGE)).put('/', page);
  const inVersion = new Set(Object.values(list).flatMap(listFiles));
  for (const name of kept) if (!inVersion.has(name)) await cache.delete(name);
  return main;
}
