import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eteritaForMonster, marketPublicationFee, marketSaleTax, npcPurchasePrice } from "./social-rules.js";

const loadData = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const inventoryData = loadData("inventario");
const monstersData = loadData("monstros");

test("Eterita por abate segue nível e rank", () => {
  assert.equal(eteritaForMonster({ nivel: 5, rank: "comum" }), 1);
  assert.equal(eteritaForMonster({ nivel: 20, rank: "comum" }), 2);
  assert.equal(eteritaForMonster({ nivel: 64, rank: "chefe" }), 120);
});

test("tarifas do mercado usam piso e mínimo", () => {
  assert.equal(marketPublicationFee(1), 1);
  assert.equal(marketPublicationFee(1000), 10);
  assert.equal(marketSaleTax(1000), 50);
  assert.equal(marketSaleTax(1), 0);
});

test("NPC compra somente itens com preço definido", () => {
  assert.equal(npcPurchasePrice({ itemType: "equipment", itemLevel: 20, rarity: "comum" }, inventoryData, monstersData), 6);
  assert.equal(npcPurchasePrice({ itemType: "equipment", itemLevel: 20, rarity: "epico" }, inventoryData, monstersData), 13);
  assert.equal(npcPurchasePrice({ itemType: "material", itemId: "folha_luminescente" }, inventoryData, monstersData), 2);
  assert.equal(npcPurchasePrice({ itemType: "material", itemId: "fragmento_do_vazio" }, inventoryData, monstersData), 24);
  assert.equal(npcPurchasePrice({ itemType: "material", itemId: "nucleo_do_guardiao" }, inventoryData, monstersData), 200);
  assert.equal(npcPurchasePrice({ itemType: "material", itemId: "essencia_do_vazio" }, inventoryData, monstersData), 1600);
  assert.equal(npcPurchasePrice({ itemType: "material", itemId: "gema_de_vida_t3" }, inventoryData, monstersData), 300);
  assert.equal(npcPurchasePrice({ itemType: "consumable", itemId: "pocao_vida_pequena" }, inventoryData, monstersData), 0);
  assert.equal(npcPurchasePrice({ itemType: "equipment", itemLevel: 20, rarity: "comum", equippedSlot: "arma" }, inventoryData, monstersData), 0);
});
