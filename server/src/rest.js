import {
  aggregateExpected,
  calculateMonsterStats,
  generateEquipment,
  levelForExperience,
  xpTotalForLevel,
} from "./game-rules.js";
import { collectionSeconds, gatheringNodeById, professionLevelForExperience } from "./profession-rules.js";
import { eteritaForMonster } from "./social-rules.js";

const MAX_REST_SECONDS = 8 * 60 * 60;
const START_DELAY_SECONDS = 60;
const REFERENCE_WINDOW_SECONDS = 300;
const MINIMUM_REFERENCE_SECONDS = 30;

function recentResults(reference, activity, disconnectedAt) {
  const field = activity === "training" ? "recentTraining" : activity === "gathering" ? "recentGathering" : "recentKills";
  const minimum = disconnectedAt - REFERENCE_WINDOW_SECONDS * 1000;
  return (reference?.[field] ?? []).filter((timestamp) => timestamp >= minimum && timestamp <= disconnectedAt);
}

function hourlyRate(reference, activity, disconnectedAt, fallback) {
  const results = recentResults(reference, activity, disconnectedAt);
  const windowSeconds = Math.min(REFERENCE_WINDOW_SECONDS, reference?.windowSeconds ?? 0);
  if (results.length > 0 && windowSeconds >= MINIMUM_REFERENCE_SECONDS) {
    return results.length / (windowSeconds / 3600);
  }
  return fallback;
}

function combineItems(items) {
  const combined = new Map();
  for (const item of items) {
    const current = combined.get(item.itemId);
    if (current) current.quantity += item.quantity;
    else combined.set(item.itemId, { ...item });
  }
  return [...combined.values()];
}

export function calculateOfflineRest({ character, reference, monstersData, inventoryData, professionsData, now, random = Math.random }) {
  const disconnectedAt = character.disconnected_at;
  const durationSeconds = Math.min(
    MAX_REST_SECONDS,
    Math.max(0, Math.floor((now - disconnectedAt) / 1000) - START_DELAY_SECONDS),
  );
  const empty = {
    durationSeconds: 0,
    experience: 0,
    professionExperience: 0,
    eteritas: 0,
    fromLevel: character.level,
    toLevel: character.level,
    levelsGained: 0,
    pendingPoints: 0,
    items: [],
    equipment: [],
    omitted: 0,
    activity: reference?.activity ?? null,
  };
  if (!reference || durationSeconds <= 0) return empty;

  const activity = reference.activity;
  let experience = 0;
  let professionExperience = 0;
  let material = null;
  let eteritas = 0;
  let equipmentCount = 0;
  let equivalent = 0;
  let monster = null;

  if (activity === "training" && character.level < 5 && character.map_id === "vilarejo_raiz_serena") {
    const rate = hourlyRate(reference, activity, disconnectedAt, 1800);
    equivalent = rate * (durationSeconds / 3600) * 0.6;
    experience = Math.floor(equivalent * 10);
    experience = Math.min(experience, Math.max(0, xpTotalForLevel(5) - character.experience_total));
  } else if (activity === "gathering" && professionsData) {
    const node = gatheringNodeById(professionsData, reference.nodeId);
    if (!node || node.mapa_id !== reference.mapId || node.profissao_id !== reference.professionId || reference.professionLevel < node.nivel_minimo_profissao) return empty;
    const seconds = collectionSeconds(professionsData, reference.toolTier);
    const rate = hourlyRate(reference, activity, disconnectedAt, 3600 / seconds);
    equivalent = rate * (durationSeconds / 3600) * 0.6;
    professionExperience = Math.floor(equivalent * (20 + 5 * node.nivel_minimo_profissao));
    const item = [...professionsData.recursos.comuns_adicionais, ...inventoryData.materiais.comuns].find((candidate) => candidate.item_id === node.item_id);
    material = {
      itemId: node.item_id,
      itemType: "material",
      name: item?.nome ?? node.item_id,
      quantity: aggregateExpected(equivalent, random),
      itemLevel: 0,
      rarity: "comum",
      slot: null,
      bonuses: {},
      equippedSlot: null,
    };
  } else if (activity === "combat") {
    const common = monstersData.catalogo.comuns
      .filter((candidate) => candidate.mapa_id === reference.mapId && candidate.nivel <= character.level)
      .sort((a, b) => b.nivel - a.nivel || a.id.localeCompare(b.id))[0];
    if (!common) return empty;
    monster = common;
    const rate = hourlyRate(reference, activity, disconnectedAt, 300);
    equivalent = rate * (durationSeconds / 3600) * 0.6;
    const monsterStats = calculateMonsterStats(common, monstersData);
    experience = Math.floor(equivalent * monsterStats.experience);
    eteritas = aggregateExpected(equivalent * eteritaForMonster(common), random);
    const table = inventoryData.tabelas_drops.comuns.find((candidate) => candidate.id === common.tabela_drops_id);
    const materialData = inventoryData.materiais.comuns.find((candidate) => candidate.item_id === table?.material_id);
    if (materialData) {
      material = {
        itemId: materialData.item_id,
        itemType: "material",
        name: materialData.nome,
        quantity: aggregateExpected(equivalent * 0.25, random),
        itemLevel: 0,
        rarity: "comum",
        slot: null,
        bonuses: {},
        equippedSlot: null,
      };
    }
    equipmentCount = aggregateExpected(equivalent * 0.05, random);
  } else {
    return empty;
  }

  const equipment = Array.from({ length: equipmentCount }, () => generateEquipment(monster.nivel, inventoryData, random));
  const items = combineItems([...(material?.quantity ? [material] : []), ...equipment.map((item) => ({ ...item }))]);
  const newLevel = levelForExperience(character.experience_total + experience);
  const professionFromLevel = reference.professionLevel ?? 1;
  const professionToLevel = activity === "gathering" ? professionLevelForExperience((reference.professionExperienceTotal ?? 0) + professionExperience) : professionFromLevel;
  return {
    durationSeconds,
    experience,
    professionExperience,
    eteritas,
    professionFromLevel,
    professionToLevel,
    professionId: reference.professionId ?? null,
    fromLevel: character.level,
    toLevel: newLevel,
    levelsGained: Math.max(0, newLevel - character.level),
    pendingPoints: Math.max(0, newLevel - character.level) * 3,
    items,
    material,
    equipment,
    omitted: 0,
    activity,
    equivalent,
    monsterId: monster?.id ?? null,
  };
}

export function mergeRestReports(previous, next) {
  if (!previous) return next;
  if (!next) return previous;
  return {
    ...next,
    durationSeconds: (previous.durationSeconds ?? 0) + (next.durationSeconds ?? 0),
    experience: (previous.experience ?? 0) + (next.experience ?? 0),
    professionExperience: (previous.professionExperience ?? 0) + (next.professionExperience ?? 0),
    eteritas: (previous.eteritas ?? 0) + (next.eteritas ?? 0),
    fromLevel: previous.fromLevel ?? next.fromLevel,
    levelsGained: (previous.levelsGained ?? 0) + (next.levelsGained ?? 0),
    pendingPoints: (previous.pendingPoints ?? 0) + (next.pendingPoints ?? 0),
    items: combineItems([...(previous.items ?? []), ...(next.items ?? [])]),
    omitted: (previous.omitted ?? 0) + (next.omitted ?? 0),
  };
}
