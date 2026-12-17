import test from "node:test";
import assert from "node:assert/strict";
import { equipmentBonuses, gemBonus, refinementCost } from "./equipment-rules.js";

test("refino aplica bônus sobre a base sem cumular", () => {
  for (let refineLevel = 0; refineLevel < 5; refineLevel += 1) {
    assert.deepEqual(refinementCost({ itemLevel: 20, refineLevel }), {
      destination: refineLevel + 1,
      eteritas: 1000,
      materials: 2 * (refineLevel + 1),
    });
  }
  const item = { itemLevel: 20, refineLevel: 5, baseBonuses: { ataque_fisico: 20, critico_percentual: 2 }, sockets: [] };
  assert.equal(refinementCost(item).destination, 6);
  assert.equal(refinementCost(item).eteritas, 12000);
  assert.equal(refinementCost(item).materials, 12);
  assert.deepEqual(equipmentBonuses(item), { ataque_fisico: 25, critico_percentual: 2.5 });
});

test("gemas somam depois do refino e fusão usa tiers", () => {
  const item = { itemLevel: 20, refineLevel: 5, baseBonuses: { ataque_fisico: 20 }, sockets: ["gema_de_lamina_t2"] };
  assert.deepEqual(gemBonus("gema_de_lamina_t2", 20), { ataque_fisico: 8 });
  assert.deepEqual(equipmentBonuses(item), { ataque_fisico: 33 });
});
