export function adventurerSkills(skillsData) {
  return skillsData.funcoes.find((role) => role.id === "aventureiro")?.skills ?? [];
}

export function skillDamage(skill, player) {
  switch (skill.id) {
    case "corte_ressonante":
      return Math.floor(1.20 * player.attackPhysical + 2 * player.forca);
    case "seta_prismatica":
      return Math.floor(1.35 * player.attackArcane + 2 * player.intelecto);
    case "investida_do_veu":
      return Math.floor(1.60 * player.attackPhysical + 3 * player.agilidade);
    case "pulso_de_guarda":
      return Math.floor(1.10 * player.attackArcane + 3 * player.vitalidade);
    case "golpe_de_vigor":
      return Math.floor(1.90 * player.attackPhysical + 4 * player.vitalidade);
    case "coro_da_fratura":
      return Math.floor(1.50 * player.attackArcane + 0.75 * player.attackPhysical + 3 * player.intelecto + 2 * player.agilidade);
    default:
      throw new Error(`Skill desconhecida: ${skill.id}`);
  }
}

export function skillShield(skill, player) {
  if (skill.id !== "pulso_de_guarda") return 0;
  return Math.floor(2 * player.defense + 5 * player.vitalidade);
}

export function skillHealing(skill, player, effectiveDamage) {
  if (skill.id !== "golpe_de_vigor" || effectiveDamage <= 0) return 0;
  return Math.min(
    Math.max(0, player.maxHealth - player.health),
    Math.floor(0.25 * effectiveDamage + 2 * player.vitalidade),
  );
}
