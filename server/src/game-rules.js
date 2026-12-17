export const TILE_SIZE = 32;
export const PLAYER_SPEED = 190;
export const BASIC_ATTACK_INTERVAL_MS = 2000;
export const INVENTORY_CAPACITY = 30;

export function xpToNext(level) {
  if (level >= 100) return 0;
  if (level >= 60) return 183000 + 3000 * (level - 60);
  return 50 * level ** 2 + 50 * level;
}

export function xpTotalForLevel(level) {
  if (level <= 1) return 0;
  if (level <= 60) return Math.floor(50 * level * (level ** 2 - 1) / 3);
  const levelsAfterSixty = level - 60;
  return 3599000 + 183000 * levelsAfterSixty + 1500 * levelsAfterSixty * (levelsAfterSixty - 1);
}

export function levelForExperience(experienceTotal) {
  const safeExperience = Math.max(0, Math.floor(experienceTotal));
  let low = 1;
  let high = 100;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (xpTotalForLevel(middle) <= safeExperience) low = middle;
    else high = middle - 1;
  }
  return low;
}

export function experienceProgress(experienceTotal, level) {
  return {
    current: Math.max(0, experienceTotal - xpTotalForLevel(level)),
    next: xpToNext(level),
  };
}

export function calculateDerivedStats(level, attributes, equippedItems = []) {
  const stats = {
    maxHealth: 100 + 10 * level + 12 * attributes.vitalidade,
    maxEnergy: 50 + 2 * level + 5 * attributes.intelecto,
    attackPhysical: 5 + 3 * attributes.forca + attributes.agilidade,
    attackArcane: 5 + 3 * attributes.intelecto,
    defense: 2 + 2 * attributes.vitalidade + Math.floor(attributes.agilidade / 2),
    critical: Math.min(30, 5 + 0.2 * attributes.agilidade),
    dodge: Math.min(20, 0.1 * attributes.agilidade),
  };

  for (const item of equippedItems) {
    const bonuses = item.bonuses ?? {};
    stats.maxHealth += bonuses.vida_maxima ?? 0;
    stats.maxEnergy += bonuses.energia_maxima ?? 0;
    stats.attackPhysical += bonuses.ataque_fisico ?? 0;
    stats.attackArcane += bonuses.ataque_arcano ?? 0;
    stats.defense += bonuses.defesa ?? 0;
    stats.critical += bonuses.critico_percentual ?? 0;
    stats.dodge += bonuses.esquiva_percentual ?? 0;
  }

  stats.critical = Math.min(45, Math.max(0, stats.critical));
  stats.dodge = Math.min(30, Math.max(0, stats.dodge));
  return stats;
}

export function calculateMonsterStats(species, rules) {
  const rank = rules.atributos.ranks[species.rank];
  const level = species.nivel;
  const baseHealth = 80 + 30 * level;
  const baseAttack = 8 + 3 * level;
  const baseDefense = 2 + Math.floor(1.2 * level);
  const baseDodge = Math.min(15, 0.1 * level);
  return {
    maxHealth: Math.floor(baseHealth * rank.multiplicador_vida),
    attack: Math.floor(baseAttack * rank.multiplicador_ataque),
    defense: Math.floor(baseDefense * rank.multiplicador_defesa),
    dodge: Math.min(20, baseDodge + rank.bonus_esquiva),
    critical: rank.critico_percentual,
    experience: Math.floor((20 + 10 * level) * rank.multiplicador_experiencia),
  };
}

export function resolveDamage({ attack, criticalChance, targetDefense, targetDodge, random = Math.random }) {
  const hitChance = Math.max(5, Math.min(100, 95 - targetDodge));
  if (random() * 100 >= hitChance) return { hit: false, critical: false, damage: 0 };
  const critical = random() * 100 < Math.max(0, Math.min(100, criticalChance));
  const afterCritical = Math.floor(attack * (critical ? 1.5 : 1));
  return {
    hit: true,
    critical,
    damage: Math.max(1, Math.floor(afterCritical * 100 / (100 + Math.max(0, targetDefense)))),
  };
}

export function rollRarity(rarities, minimum = "comum", random = Math.random) {
  const minimumIndex = rarities.findIndex((rarity) => rarity.id === minimum);
  const eligible = rarities.slice(Math.max(0, minimumIndex));
  const total = eligible.reduce((sum, rarity) => sum + rarity.peso, 0);
  let roll = random() * total;
  for (const rarity of eligible) {
    roll -= rarity.peso;
    if (roll < 0) return rarity;
  }
  return eligible.at(-1);
}

export function generateEquipment(monsterLevel, inventoryData, random = Math.random, minimumRarity = "comum") {
  const base = inventoryData.itens_base[Math.floor(random() * inventoryData.itens_base.length)];
  const rarity = rollRarity(inventoryData.raridades, minimumRarity, random);
  const n = monsterLevel;
  const m = rarity.multiplicador;
  let bonuses;
  switch (base.slot) {
    case "arma":
      bonuses = { ataque_fisico: Math.max(1, Math.floor(n * m)), ataque_arcano: Math.max(1, Math.floor(n * m)) };
      break;
    case "elmo":
      bonuses = { defesa: Math.max(1, Math.floor(0.4 * n * m)), energia_maxima: Math.max(1, Math.floor(n * m)) };
      break;
    case "peitoral":
      bonuses = { defesa: Math.max(1, Math.floor(0.8 * n * m)), vida_maxima: Math.max(1, Math.floor(4 * n * m)) };
      break;
    case "botas":
      bonuses = { esquiva_percentual: Math.min(10, Number((0.05 * n * m).toFixed(2))) };
      break;
    case "anel":
      bonuses = { critico_percentual: Math.min(15, Number((0.08 * n * m).toFixed(2))) };
      break;
    case "amuleto":
      bonuses = { vida_maxima: Math.max(1, Math.floor(2 * n * m)), energia_maxima: Math.max(1, Math.floor(2 * n * m)) };
      break;
    default:
      throw new Error(`Slot de equipamento desconhecido: ${base.slot}`);
  }
  return {
    itemId: base.item_id,
    itemType: "equipment",
    name: base.nome,
    quantity: 1,
    itemLevel: n,
    rarity: rarity.id,
    slot: base.slot,
    bonuses,
    equippedSlot: null,
  };
}

export function aggregateExpected(value, random = Math.random) {
  const integer = Math.floor(value);
  return integer + (random() < value - integer ? 1 : 0);
}

export function distanceInTiles(first, second) {
  return Math.max(Math.abs(first.x - second.x), Math.abs(first.y - second.y)) / TILE_SIZE;
}
