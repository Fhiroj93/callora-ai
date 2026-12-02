import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Hide all but the last 2 digits of a phone number, e.g. +91******42. */
export function maskPhone(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  const d = s.replace(/\D/g, "");
  if (d.length < 4) return "••••";
  return `${s.startsWith("+") ? "+" : ""}${"•".repeat(Math.max(4, d.length - 2))}${d.slice(-2)}`;
}
