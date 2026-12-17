import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createBackup, pruneBackups } from "./backup.js";

const filename = (date) => `jogo-${date.toISOString().replace(/:/g, "-")}.sqlite`;

test("backup é restaurável e retenção preserva diários e semanais", () => {
  const directory = path.resolve("data", `.backup-${process.pid}-${Date.now()}`);
  mkdirSync(directory, { recursive: true });
  const database = new DatabaseSync(":memory:");
  let restored;
  try {
    database.exec("CREATE TABLE progress (id INTEGER PRIMARY KEY, value TEXT NOT NULL)");
    database.prepare("INSERT INTO progress(value) VALUES (?)").run("salvo");
    const now = new Date("2026-12-17T12:00:00.000Z");
    const backupPath = createBackup(database, directory, now);
    restored = new DatabaseSync(backupPath);
    assert.equal(restored.prepare("SELECT value FROM progress").get().value, "salvo");
    assert.equal(restored.prepare("PRAGMA quick_check").get().quick_check, "ok");
    restored.close();
    restored = null;

    const oldFiles = [
      new Date("2026-12-17T11:00:00.000Z"),
      new Date("2026-12-15T12:00:00.000Z"),
      new Date("2026-12-07T12:00:00.000Z"),
      new Date("2026-11-07T12:00:00.000Z"),
    ];
    for (const date of oldFiles) writeFileSync(path.join(directory, filename(date)), "");
    pruneBackups(directory, now);
    assert.ok(existsSync(backupPath));
    assert.ok(existsSync(path.join(directory, filename(oldFiles[1]))));
    assert.ok(existsSync(path.join(directory, filename(oldFiles[2]))));
    assert.ok(!existsSync(path.join(directory, filename(oldFiles[0]))));
    assert.ok(!existsSync(path.join(directory, filename(oldFiles[3]))));
  } finally {
    if (restored) restored.close();
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
