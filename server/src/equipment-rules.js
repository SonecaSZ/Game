export function refinedBonuses(item) {
  const multiplier = 1 + 0.05 * (item.refineLevel ?? 0);
  const bonuses = {};
  for (const [key, base] of Object.entries(item.baseBonuses ?? item.bonuses ?? {})) {
    bonuses[key] = key.includes("percentual")
      ? Number((base * multiplier).toFixed(2))
      : Math.floor(base * multiplier);
  }
  return bonuses;
}

export function gemDefinition(itemId) {
  const match = /^gema_de_(lamina|arcano|guarda|vida|energia)_t([123])$/.exec(itemId);
  return match ? { type: match[1], tier: Number(match[2]) } : null;
}

export function gemBonus(itemId, itemLevel) {
  const gem = gemDefinition(itemId);
  if (!gem) return null;
  const { type, tier } = gem;
  switch (type) {
    case "lamina": return { ataque_fisico: Math.max(1, Math.floor(0.2 * itemLevel * tier)) };
    case "arcano": return { ataque_arcano: Math.max(1, Math.floor(0.2 * itemLevel * tier)) };
    case "guarda": return { defesa: Math.max(1, Math.floor(0.1 * itemLevel * tier)) };
    case "vida": return { vida_maxima: Math.max(1, Math.floor(itemLevel * tier)) };
    case "energia": return { energia_maxima: Math.max(1, Math.floor(0.5 * itemLevel * tier)) };
    default: return null;
  }
}

export function equipmentBonuses(item) {
  const bonuses = refinedBonuses(item);
  for (const gemId of item.sockets ?? []) {
    const bonus = gemBonus(gemId, item.itemLevel);
    for (const [key, value] of Object.entries(bonus ?? {})) bonuses[key] = (bonuses[key] ?? 0) + value;
  }
  return bonuses;
}

export function refinementCost(item) {
  const destination = (item.refineLevel ?? 0) + 1;
  return {
    destination,
    eteritas: (destination <= 5 ? 50 * item.itemLevel : 100 * item.itemLevel * destination),
    materials: 2 * destination,
  };
}
