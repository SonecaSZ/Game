export function professionXpToNext(level) {
  return level >= 50 ? 0 : 40 + 20 * level;
}

export function professionTotalForLevel(level) {
  if (level <= 1) return 0;
  return 40 * (level - 1) + 10 * (level - 1) * level;
}

export function professionLevelForExperience(experience) {
  let level = 1;
  while (level < 50 && professionTotalForLevel(level + 1) <= experience) level += 1;
  return level;
}

export function professionProgress(experience, level) {
  return {
    current: Math.max(0, experience - professionTotalForLevel(level)),
    next: professionXpToNext(level),
  };
}

export function collectionSeconds(professionsData, toolTier) {
  const tool = professionsData.ferramentas.tiers.find((tier) => tier.tier === toolTier) ?? professionsData.ferramentas.tiers[0];
  return Math.max(2, 6 * tool.multiplicador_tempo);
}

export function gatheringNodeById(professionsData, nodeId) {
  return professionsData.pontos_coleta.catalogo.find((node) => node.ponto_id === nodeId) ?? null;
}
