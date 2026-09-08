// lib/session.ts
// Store por chave sobre sessionStorage, consumível via useSyncExternalStore.
// - getServerSnapshot devolve sempre null: o HTML do servidor nunca tem resultado, e o
//   primeiro render do cliente (hidratação) usa esse mesmo null — sem divergência.
// - getSnapshot lê do sessionStorage com cache em memória (a mesma string bruta devolve o
//   mesmo objeto, como useSyncExternalStore exige), tolerando ausência/erro do storage.
// - writeSession/clearSession atualizam o cache e notificam os assinantes da chave.
import { useCallback, useSyncExternalStore } from "react";

type Entry = { raw: string | null; value: unknown };
const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();

function rawFromStorage(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function notify(key: string): void {
  listeners.get(key)?.forEach((cb) => cb());
}

// Leitura tolerante (pode não existir no SSR ou lançar). Com cache: se a string bruta no
// storage não mudou, devolve o mesmo objeto.
export function readSession<T>(key: string): T | null {
  const raw = rawFromStorage(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T | null;
  const value = parse(raw);
  cache.set(key, { raw, value });
  return value as T | null;
}

export function writeSession(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  try {
    sessionStorage.setItem(key, raw);
  } catch {
    // storage cheio/indisponível: segue só em memória
  }
  cache.set(key, { raw, value });
  notify(key);
}

export function clearSession(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignora
  }
  cache.set(key, { raw: null, value: null });
  notify(key);
}

export function subscribeSession(key: string, cb: () => void): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(cb);
  return () => {
    set.delete(cb);
    if (set.size === 0) listeners.delete(key);
  };
}

export function getServerSnapshot(): null {
  return null;
}

// Valor persistido para `key`: null no servidor e na hidratação; depois, o que estiver
// no sessionStorage (atualizado por writeSession/clearSession).
export function useSessionValue<T>(key: string): T | null {
  const subscribe = useCallback((cb: () => void) => subscribeSession(key, cb), [key]);
  const getSnapshot = useCallback(() => readSession<T>(key), [key]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
