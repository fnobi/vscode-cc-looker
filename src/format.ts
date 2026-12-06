import * as path from "path";
import { ProjectEntry } from "./sessionScanner";

export function projectName(project: ProjectEntry): string {
  return path.basename(project.cwd) || project.cwd;
}

export function sessionLabel(count: number): string {
  return count === 1 ? "1 session" : `${count} sessions`;
}

export function relativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);
  const units: [string, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];

  if (diffSec < 60) {
    return "just now";
  }

  for (const [unit, secs] of units) {
    const value = Math.floor(diffSec / secs);
    if (value >= 1) {
      return `${value} ${unit}${value > 1 ? "s" : ""} ago`;
    }
  }
  return "just now";
}
