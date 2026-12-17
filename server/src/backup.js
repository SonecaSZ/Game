import { mkdirSync, readdirSync, unlinkSync } from "node:fs";
import path from "node:path";

const DAY_MS = 24 * 60 * 60 * 1000;
const BACKUP_PATTERN = /^jogo-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z)\.sqlite$/;

function timestamp(date) {
  return date.toISOString().replace(/:/g, "-");
}

function weekKey(date) {
  const firstDay = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return `${date.getUTCFullYear()}-${Math.floor((date - firstDay) / (7 * DAY_MS))}`;
}

export function pruneBackups(directory, now = new Date()) {
  mkdirSync(directory, { recursive: true });
  const files = readdirSync(directory)
    .map((name) => ({ name, match: BACKUP_PATTERN.exec(name) }))
    .filter((entry) => entry.match)
    .map((entry) => ({ name: entry.name, date: new Date(entry.match[1].replace(/-(\d{2})-(\d{2})\.(\d{3}Z)$/, ":$1:$2.$3")) }))
    .filter((entry) => Number.isFinite(entry.date.getTime()))
    .sort((first, second) => second.date - first.date);
  const daily = new Set();
  const weekly = new Set();
  for (const file of files) {
    const age = now - file.date;
    const day = file.date.toISOString().slice(0, 10);
    const week = weekKey(file.date);
    const keepDaily = age >= 0 && age <= 7 * DAY_MS && !daily.has(day);
    const keepWeekly = age >= 0 && age <= 28 * DAY_MS && !weekly.has(week);
    if (keepDaily) daily.add(day);
    if (keepWeekly) weekly.add(week);
    if (!keepDaily && !keepWeekly) unlinkSync(path.join(directory, file.name));
  }
}

export function createBackup(db, directory, now = new Date()) {
  mkdirSync(directory, { recursive: true });
  const destination = path.resolve(directory, `jogo-${timestamp(now)}.sqlite`);
  db.exec(`VACUUM INTO '${destination.replaceAll("'", "''")}'`);
  pruneBackups(directory, now);
  return destination;
}
