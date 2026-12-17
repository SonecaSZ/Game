import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adventurerSkills, skillDamage, skillHealing, skillShield } from "./skill-rules.js";

const skillsData = JSON.parse(readFileSync(new URL("../../data/skills.json", import.meta.url), "utf8"));
const skills = new Map(adventurerSkills(skillsData).map((skill) => [skill.id, skill]));
const player = {
  attackPhysical: 100,
  attackArcane: 80,
  defense: 40,
  forca: 20,
  agilidade: 15,
  intelecto: 25,
  vitalidade: 30,
  health: 200,
  maxHealth: 500,
};

test("seis fórmulas de dano seguem o catálogo", () => {
  const expected = {
    corte_ressonante: 160,
    seta_prismatica: 158,
    investida_do_veu: 205,
    pulso_de_guarda: 178,
    golpe_de_vigor: 310,
    coro_da_fratura: 300,
  };
  for (const [id, damage] of Object.entries(expected)) assert.equal(skillDamage(skills.get(id), player), damage, id);
});

test("escudo substitui pelo valor calculado e cura respeita dano efetivo e vida faltante", () => {
  assert.equal(skillShield(skills.get("pulso_de_guarda"), player), 230);
  assert.equal(skillShield(skills.get("corte_ressonante"), player), 0);
  assert.equal(skillHealing(skills.get("golpe_de_vigor"), player, 40), 70);
  assert.equal(skillHealing(skills.get("golpe_de_vigor"), player, 4000), 300);
  assert.equal(skillHealing(skills.get("golpe_de_vigor"), player, 0), 0);
  assert.equal(skillHealing(skills.get("corte_ressonante"), player, 100), 0);
});

test("skills de classe usam fórmulas e escudo próprios", () => {
  const classData = JSON.parse(readFileSync(new URL("../../data/clans.json", import.meta.url), "utf8"));
  const classSkills = new Map(classData.skills.map((skill) => [skill.id, skill]));
  assert.equal(skillDamage(classSkills.get("tiro_de_horizonte"), player), 325);
  assert.equal(skillDamage(classSkills.get("colapso_do_coracao"), player), 365);
  assert.equal(skillDamage(classSkills.get("ruptura_sismica"), player), 220);
  assert.equal(skillShield(classSkills.get("barreira_do_bastiao"), player), 360);
});

test("catálogo mantém desbloqueios, custos e recargas", () => {
  assert.deepEqual([...skills.values()].map((skill) => skill.nivel_minimo), [1, 5, 10, 15, 20, 30]);
  assert.deepEqual([...skills.values()].map((skill) => skill.custo_energia), [4, 8, 12, 16, 20, 32]);
  assert.deepEqual([...skills.values()].map((skill) => skill.tempo_recarga_segundos), [3, 4, 8, 12, 16, 24]);
});
