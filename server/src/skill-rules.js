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
    case "ruptura_sismica":
      return Math.floor(1.40 * player.attackPhysical + 4 * player.forca);
    case "contragolpe_dourado":
      return Math.floor(2.20 * player.attackPhysical + 5 * player.vitalidade);
    case "salto_da_bruma":
      return Math.floor(1.50 * player.attackPhysical + 4 * player.agilidade);
    case "chuva_prismatica":
      return Math.floor(1.25 * player.attackArcane + 3 * player.agilidade);
    case "tiro_de_horizonte":
      return Math.floor(2.50 * player.attackPhysical + 5 * player.agilidade);
    case "pulso_de_eter":
      return Math.floor(1.60 * player.attackArcane + 3 * player.intelecto);
    case "tempestade_de_notas":
      return Math.floor(1.30 * player.attackArcane + 2 * player.intelecto);
    case "colapso_do_coracao":
      return Math.floor(3.00 * player.attackArcane + 5 * player.intelecto);
    default:
      throw new Error(`Skill desconhecida: ${skill.id}`);
  }
}

export function skillShield(skill, player) {
  if (skill.id === "pulso_de_guarda") return Math.floor(2 * player.defense + 5 * player.vitalidade);
  if (skill.id === "barreira_do_bastiao") return Math.floor(3 * player.defense + 8 * player.vitalidade);
  return 0;
}

export function skillHealing(skill, player, effectiveDamage) {
  if (skill.id !== "golpe_de_vigor" || effectiveDamage <= 0) return 0;
  return Math.min(
    Math.max(0, player.maxHealth - player.health),
    Math.floor(0.25 * effectiveDamage + 2 * player.vitalidade),
  );
}
