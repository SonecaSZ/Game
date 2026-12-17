import test from "node:test";
import assert from "node:assert/strict";
import { eteritaForMonster, marketPublicationFee, marketSaleTax } from "./social-rules.js";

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
