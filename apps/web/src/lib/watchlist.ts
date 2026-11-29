import { useSyncExternalStore } from "react";

const KEY = "linkedout.watching.v1";

export type WatchedCompany = {
  id: string;
  slug: string;
  name: string;
};

export function toggleEntry(
  list: WatchedCompany[],
  company: WatchedCompany,
): WatchedCompany[] {
  return list.some((item) => item.id === company.id)
    ? list.filter((item) => item.id !== company.id)
    : [...list, company];
}

export function removeEntry(
  list: WatchedCompany[],
  id: string,
): WatchedCompany[] {
  return list.filter((item) => item.id !== id);
}

let cached: WatchedCompany[] | null = null;
const listeners = new Set<() => void>();

function read(): WatchedCompany[] {
  if (cached) return cached;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cached = Array.isArray(parsed) ? (parsed as WatchedCompany[]) : [];
  } catch {
    cached = [];
  }
  return cached;
}

function write(next: WatchedCompany[]): void {
  cached = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = () => {
    cached = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getServerSnapshot(): WatchedCompany[] {
  return [];
}

export function useWatchlist(): WatchedCompany[] {
  return useSyncExternalStore(subscribe, read, getServerSnapshot);
}

export function toggleWatch(company: WatchedCompany): void {
  write(toggleEntry(read(), company));
}

export function unwatch(id: string): void {
  write(removeEntry(read(), id));
}
