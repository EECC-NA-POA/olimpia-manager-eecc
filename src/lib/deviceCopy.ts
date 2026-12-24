import type { QueryKey } from '@tanstack/react-query';
import { t } from '@/i18n/t';

/**
 * O que a pessoa leu do evento, guardado no aparelho para abrir sem internet (IndexedDB).
 * Nada aqui pode parar a tela: sem espaço, em aba anônima ou com o banco do aparelho travado, segue sem a cópia.
 */
const DB = 'olimpia-copia';
const STORE = 'leituras';
/** Aumentar quando mudar o formato de alguma leitura guardada: as antigas são jogadas fora */
const FORMAT = 1;
const LIMIT_MS = 1_500;
const MAX_AGE_MS = 7 * 24 * 60 * 60_000;

export interface DeviceCopy {
  queryHash: string;
  queryKey: QueryKey;
  data: unknown;
  readAt: number;
}

interface Row extends DeviceCopy {
  id: string;
  format: number;
}

/** De quem é, e de qual evento */
export const getOwner = (userId: string, eventId: string) => `${userId}|${eventId}|`;

const openDatabase = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open(DB, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
  request.onsuccess = () => {
    // Outra aba, com uma versão nova do site, não pode ficar esperando esta
    request.result.onversionchange = () => request.result.close();
    resolve(request.result);
  };
  request.onerror = () => reject(request.error);
});
let database: Promise<IDBDatabase> | null = null;

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const work = async () => {
    const db = await (database ??= openDatabase());
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = act(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error);
    });
  };
  try {
    return await Promise.race([work(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error(t('Tempo esgotado'))), LIMIT_MS))]);
  } catch (error) {
    console.error('A cópia no aparelho falhou:', error);
    database = null;
    return undefined;
  }
}

const isUsable = ({ format }: Row) => format === FORMAT;

export async function readCopy(owner: string, queryHash: string): Promise<DeviceCopy | undefined> {
  const row = await run<Row | undefined>('readonly', store => store.get(owner + queryHash));
  return row && isUsable(row) ? row : undefined;
}

export const listCopies = async (owner: string): Promise<DeviceCopy[]> =>
  ((await run<Row[]>('readonly', store => store.getAll(IDBKeyRange.bound(owner, `${owner}\uffff`)))) ?? []).filter(isUsable);

export const writeCopy = (owner: string, copy: DeviceCopy) =>
  run('readwrite', store => store.put({ ...copy, id: owner + copy.queryHash, format: FORMAT } satisfies Row));

/** Muda uma leitura que já está guardada. A hora dela continua a mesma. */
export async function changeCopy<T>(owner: string, queryHash: string, edit: (data: T) => T) {
  const copy = await readCopy(owner, queryHash);
  if (copy) await writeCopy(owner, { ...copy, data: edit(copy.data as T) });
}

/** Tudo, ao sair da conta. Com `owner`, só o que é de outra conta, de outro evento, ou velho demais. */
export async function clearCopies(owner?: string) {
  if (!owner) return run('readwrite', store => store.clear());
  const rows = await run<Row[]>('readonly', store => store.getAll());
  for (const { id, readAt } of rows ?? []) {
    if (!id.startsWith(owner) || Date.now() - readAt > MAX_AGE_MS) await run('readwrite', store => store.delete(id));
  }
}
