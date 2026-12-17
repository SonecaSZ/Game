import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregateExpected,
  calculateDerivedStats,
  calculateMonsterStats,
  experienceProgress,
  generateEquipment,
  levelForExperience,
  resolveDamage,
  xpToNext,
  xpTotalForLevel,
} from "./game-rules.js";
import { calculateOfflineRest, mergeRestReports } from "./rest.js";
import { readFileSync } from "node:fs";

const loadData = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const monstersData = loadData("monstros");
const inventoryData = loadData("inventario");
const baseAttributes = { forca: 5, agilidade: 5, intelecto: 5, vitalidade: 5 };

test("curva de XP mantém os valores documentados e os limites", () => {
  assert.equal(xpToNext(1), 100);
  assert.equal(xpToNext(5), 1500);
  assert.equal(xpToNext(59), 177000);
  assert.equal(xpToNext(60), 183000);
  assert.equal(xpToNext(99), 300000);
  assert.equal(xpToNext(100), 0);
  assert.equal(xpTotalForLevel(5), 2000);
  assert.equal(xpTotalForLevel(60), 3599000);
  assert.equal(xpTotalForLevel(99), 12959000);
  assert.equal(xpTotalForLevel(100), 13259000);
  assert.equal(levelForExperience(0), 1);
  assert.equal(levelForExperience(99), 1);
  assert.equal(levelForExperience(100), 2);
  assert.equal(levelForExperience(1999), 4);
  assert.equal(levelForExperience(2000), 5);
  assert.equal(levelForExperience(Number.MAX_SAFE_INTEGER), 100);
  assert.deepEqual(experienceProgress(2000, 5), { current: 0, next: 1500 });
});

test("atributos básicos e equipamentos produzem os derivados esperados", () => {
  assert.deepEqual(calculateDerivedStats(1, baseAttributes), {
    maxHealth: 170,
    maxEnergy: 77,
    attackPhysical: 25,
    attackArcane: 20,
    defense: 14,
    critical: 6,
    dodge: 0.5,
  });
  const equipped = calculateDerivedStats(5, baseAttributes, [
    { bonuses: { ataque_fisico: 10, defesa: 4, critico_percentual: 100, esquiva_percentual: 100 } },
  ]);
  assert.equal(equipped.maxHealth, 210);
  assert.equal(equipped.attackPhysical, 35);
  assert.equal(equipped.defense, 18);
  assert.equal(equipped.critical, 45);
  assert.equal(equipped.dodge, 30);
});

test("monstro comum usa fórmulas de nível e rank", () => {
  const fox = monstersData.catalogo.comuns.find((monster) => monster.id === "raposa_de_bruma");
  assert.deepEqual(calculateMonsterStats(fox, monstersData), {
    maxHealth: 230,
    attack: 23,
    defense: 8,
    dodge: 0.5,
    critical: 5,
    experience: 70,
  });
});

test("resolução de dano trata erro, acerto e crítico deterministicamente", () => {
  assert.deepEqual(resolveDamage({ attack: 25, criticalChance: 0, targetDefense: 8, targetDodge: 0, random: () => 0.99 }), {
    hit: false, critical: false, damage: 0,
  });
  assert.deepEqual(resolveDamage({ attack: 25, criticalChance: 0, targetDefense: 8, targetDodge: 0, random: () => 0 }), {
    hit: true, critical: false, damage: 23,
  });
  assert.deepEqual(resolveDamage({ attack: 25, criticalChance: 100, targetDefense: 8, targetDodge: 0, random: () => 0 }), {
    hit: true, critical: true, damage: 34,
  });
});

test("geração cobre os seis slots e preserva nível e bônus", () => {
  const slots = new Set();
  for (let index = 0; index < 30; index += 1) {
    const item = generateEquipment(5, inventoryData, () => 0);
    slots.add(item.slot);
    assert.equal(item.itemLevel, 5);
    assert.equal(item.rarity, "comum");
    assert.ok(Object.keys(item.bonuses).length > 0);
  }
  assert.equal(slots.size, 1);
  const rare = generateEquipment(18, inventoryData, () => 0, "raro");
  assert.equal(rare.rarity, "raro");
});

test("quantidade esperada agregada faz no máximo uma rolagem de fração", () => {
  assert.equal(aggregateExpected(4.25, () => 0.99), 4);
  assert.equal(aggregateExpected(4.25, () => 0.1), 5);
  assert.equal(aggregateExpected(4, () => 0.1), 4);
});

test("Descanso respeita espera inicial e limita treino ao nível 5", () => {
  const now = 10_000_000;
  const character = {
    level: 1,
    experience_total: 0,
    disconnected_at: now - 3600_000,
    map_id: "vilarejo_raiz_serena",
  };
  const report = calculateOfflineRest({
    character,
    reference: { activity: "training", recentTraining: [], windowSeconds: 0 },
    monstersData,
    inventoryData,
    now,
    random: () => 0.99,
  });
  assert.equal(report.durationSeconds, 3540);
  assert.equal(report.experience, 2000);
  assert.equal(report.toLevel, 5);
  assert.equal(report.pendingPoints, 12);
  assert.equal(report.equipment.length, 0);
  const noRest = calculateOfflineRest({
    character: { ...character, disconnected_at: now - 60_000 },
    reference: { activity: "training" },
    monstersData,
    inventoryData,
    now,
  });
  assert.equal(noRest.experience, 0);
});

test("Descanso de combate usa 60%, drops agregados e somente comuns", () => {
  const now = 10_000_000;
  const character = {
    level: 5,
    experience_total: 2000,
    disconnected_at: now - 3660_000,
    map_id: "bosque_dos_sussurros",
  };
  const report = calculateOfflineRest({
    character,
    reference: { activity: "combat", mapId: "bosque_dos_sussurros", recentKills: [], windowSeconds: 0 },
    monstersData,
    inventoryData,
    now,
    random: () => 0.99,
  });
  assert.equal(report.durationSeconds, 3600);
  assert.equal(report.monsterId, "raposa_de_bruma");
  assert.equal(report.experience, 12600);
  assert.equal(report.material.quantity, 45);
  assert.equal(report.equipment.length, 9);
  assert.ok(report.equipment.every((item) => item.itemLevel === 5));
});

test("referência online válida substitui a taxa conservadora", () => {
  const now = 10_000_000;
  const disconnectedAt = now - 3660_000;
  const report = calculateOfflineRest({
    character: { level: 5, experience_total: 2000, disconnected_at: disconnectedAt, map_id: "bosque_dos_sussurros" },
    reference: {
      activity: "combat",
      mapId: "bosque_dos_sussurros",
      recentKills: Array.from({ length: 10 }, (_, index) => disconnectedAt - index * 1000),
      windowSeconds: 300,
    },
    monstersData,
    inventoryData,
    now,
    random: () => 0.99,
  });
  assert.equal(report.experience, 5040);
});

test("relatórios pendentes são combinados sem perder itens", () => {
  const merged = mergeRestReports(
    { durationSeconds: 10, experience: 20, fromLevel: 1, levelsGained: 1, pendingPoints: 3, items: [{ itemId: "a", quantity: 2 }], omitted: 1 },
    { durationSeconds: 20, experience: 30, toLevel: 3, levelsGained: 1, pendingPoints: 3, items: [{ itemId: "a", quantity: 3 }], omitted: 2 },
  );
  assert.equal(merged.durationSeconds, 30);
  assert.equal(merged.experience, 50);
  assert.equal(merged.items[0].quantity, 5);
  assert.equal(merged.omitted, 3);
});
