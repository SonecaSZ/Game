import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectionSeconds, professionLevelForExperience, professionProgress, professionTotalForLevel, professionXpToNext } from "./profession-rules.js";
import { calculateOfflineRest } from "./rest.js";

const loadData = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const professionsData = loadData("profissoes");
const monstersData = loadData("monstros");
const inventoryData = loadData("inventario");

test("progressão de profissão segue fórmulas e limite 50", () => {
  assert.equal(professionXpToNext(1), 60);
  assert.equal(professionTotalForLevel(2), 60);
  assert.equal(professionTotalForLevel(50), 26460);
  assert.equal(professionLevelForExperience(0), 1);
  assert.equal(professionLevelForExperience(60), 2);
  assert.equal(professionLevelForExperience(26460), 50);
  assert.deepEqual(professionProgress(60, 2), { current: 0, next: 80 });
  assert.equal(collectionSeconds(professionsData, 1), 6);
  assert.ok(Math.abs(collectionSeconds(professionsData, 4) - 4.2) < 1e-9);
});

test("Descanso de coleta concede somente recurso comum e XP de profissão", () => {
  const now = 10_000_000;
  const report = calculateOfflineRest({
    character: { level: 5, experience_total: 2000, disconnected_at: now - 3660_000, map_id: "bosque_dos_sussurros" },
    reference: {
      activity: "gathering",
      mapId: "bosque_dos_sussurros",
      nodeId: "no_folha_bosque",
      professionId: "herborismo",
      professionLevel: 1,
      professionExperienceTotal: 0,
      toolTier: 1,
      recentGathering: [],
      windowSeconds: 0,
    },
    monstersData,
    inventoryData,
    professionsData,
    now,
    random: () => 0.99,
  });
  assert.equal(report.experience, 0);
  assert.equal(report.professionExperience, 9000);
  assert.equal(report.professionToLevel, 28);
  assert.equal(report.material.itemId, "folha_luminescente");
  assert.equal(report.material.quantity, 360);
  assert.equal(report.equipment.length, 0);
});
