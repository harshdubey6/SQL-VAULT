import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { FolderColor } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, secs] of units) {
    if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  }
  return "just now";
}

/** Folder accent colors (keys are stored in the DB; "gold" is the default/neutral one). */
export const folderColorHex: Record<FolderColor, string> = {
  gold: "#3a3935",
  amber: "#d9930d",
  rose: "#e8673f",
  emerald: "#2f9e44",
  sky: "#1c7ed6",
  violet: "#7048e8",
};

export const folderColorLabel: Record<FolderColor, string> = {
  gold: "Ink",
  amber: "Amber",
  rose: "Coral",
  emerald: "Green",
  sky: "Blue",
  violet: "Violet",
};

/** First meaningful line of SQL, for list previews. */
export function sqlPreview(sql: string, max = 140): string {
  const flat = sql
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--.*$/gm, " ")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat || "-- empty query";
}
