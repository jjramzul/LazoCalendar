"use client";
import { useSyncExternalStore } from "react";

const key = (code: string) => `lazo:opened:${code}`;
const listeners = new Set<() => void>();

function read(code: string) {
  try {
    return localStorage.getItem(key(code)) ?? "";
  } catch {
    return "";
  }
}

export function markOpened(code: string, day: number) {
  const cur = read(code).split(",").filter(Boolean);
  if (!cur.includes(String(day))) cur.push(String(day));
  try {
    localStorage.setItem(key(code), cur.join(","));
  } catch {}
  listeners.forEach((l) => l());
}

/** Días abiertos por este dispositivo (demo). Se reemplaza por datos del servidor. */
export function useOpened(code: string): number[] {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => read(code),
    () => "",
  );
  return raw ? raw.split(",").map(Number) : [];
}
