import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Adres http(s) albo `undefined` — `javascript:` w linku wykonałby kod w naszej aplikacji. */
export function safeExternalUrl(url: string): string | undefined {
  return /^https?:\/\//i.test(url) ? url : undefined
}

export function openExternalUrl(url: string) {
  const safe = safeExternalUrl(url)
  if (safe) window.open(safe, '_blank', 'noopener,noreferrer')
}
