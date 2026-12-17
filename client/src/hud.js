import skillsData from "../../data/skills.json";
import professionsData from "../../data/profissoes.json";
import worldData from "../../data/mundo.json";

const number = (value) => Math.round((value ?? 0) * 100) / 100;
const percent = (value) => `${number(value)}%`;
const slotNames = {
  arma: "Arma",
  elmo: "Elmo",
  peitoral: "Peitoral",
  botas: "Botas",
  anel: "Anel",
  amuleto: "Amuleto",
};
const bonusNames = {
  ataque_fisico: "Ataque físico",
  ataque_arcano: "Ataque arcano",
  defesa: "Defesa",
  vida_maxima: "Vida",
  energia_maxima: "Energia",
  critico_percentual: "Crítico",
  esquiva_percentual: "Esquiva",
};

function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}min` : `${Math.max(1, minutes)}min`;
}

export function createHud(send) {
  const elements = Object.fromEntries([
    "health-text", "health-fill", "energy-text", "energy-fill", "xp-text", "pending-points",
    "player-level", "shield-text", "skills-list", "attr-forca", "attr-agilidade", "attr-intelecto", "attr-vitalidade",
    "stat-attack-physical", "stat-attack-arcane", "stat-defense", "stat-critical-dodge",
    "auto-attack-button", "auto-collect-button", "attack-button", "target-name", "action-message",
    "inventory-capacity", "equipment-list", "inventory-list", "rest-modal", "rest-content", "rest-close-button",
    "profession-list", "profession-details", "profession-summary", "auto-gather-button", "upgrade-tool-button", "gathering-status",
    "fast-travel-list", "travel-status",
  ].map((id) => [id, document.getElementById(id)]));
  let currentPlayer = null;
  let pendingRest = null;
  let skillState = { cooldowns: {}, shield: 0, shieldUntil: 0 };
  let professionState = { professions: [], selectedProfessionId: "herborismo", autoGather: false, gathering: null };
  let travelState = { attunedMaps: [], channel: null, cooldownUntil: 0 };
  const travelButtons = new Map();
  const professionButtons = new Map();
  for (const profession of professionsData.profissoes) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = profession.nome;
    button.addEventListener("click", () => send("selectProfession", { professionId: profession.id }));
    elements["profession-list"].append(button);
    professionButtons.set(profession.id, button);
  }
  elements["auto-gather-button"].addEventListener("click", () => send("toggleAutoGather", { enabled: !professionState.autoGather }));
  elements["upgrade-tool-button"].addEventListener("click", () => send("upgradeTool", { professionId: professionState.selectedProfessionId }));
  const skills = skillsData.funcoes.find((role) => role.id === "aventureiro").skills;
  const skillButtons = new Map();

  for (const [index, skill] of skills.entries()) {
    const row = document.createElement("li");
    const hotkey = document.createElement("span");
    hotkey.className = "skill-icon";
    hotkey.textContent = String(index + 1);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "skill-action";
    const name = document.createElement("strong");
    name.textContent = skill.nome;
    const details = document.createElement("small");
    details.textContent = `${skill.tipo_dano} · ${skill.custo_energia} energia · ${skill.tempo_recarga_segundos}s`;
    button.append(name, details);
    button.addEventListener("click", () => send("skill", { skillId: skill.id, targetId: currentPlayer?.targetId || null }));
    const status = document.createElement("b");
    row.append(hotkey, button, status);
    elements["skills-list"].append(row);
    skillButtons.set(skill.id, { row, button, status, skill });
  }

  elements["attack-button"].addEventListener("click", () => send("attack", { targetId: currentPlayer?.targetId || null }));
  elements["auto-attack-button"].addEventListener("click", () => send("toggleAutoAttack", { enabled: !currentPlayer?.autoAttack }));
  elements["auto-collect-button"].addEventListener("click", () => send("toggleAutoCollect", { enabled: !currentPlayer?.autoCollect }));
  document.querySelectorAll(".attribute-add").forEach((button) => {
    button.addEventListener("click", () => send("allocateAttribute", { attribute: button.dataset.attribute, points: 1 }));
  });
  elements["rest-close-button"].addEventListener("click", () => {
    elements["rest-modal"].hidden = true;
    if (pendingRest) send("ackRest", {});
    pendingRest = null;
  });
  document.addEventListener("keydown", (event) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    const skill = skills[Number(event.key) - 1];
    if (!skill || !currentPlayer) return;
    event.preventDefault();
    send("skill", { skillId: skill.id, targetId: currentPlayer.targetId || null });
  });

  function updateSkills() {
    const now = Date.now();
    for (const [skillId, { row, button, status, skill }] of skillButtons) {
      const unlocked = currentPlayer && currentPlayer.level >= skill.nivel_minimo;
      const remaining = Math.max(0, (skillState.cooldowns[skillId] ?? 0) - now);
      row.classList.toggle("available", Boolean(unlocked));
      button.disabled = !unlocked || currentPlayer.dead || currentPlayer.energy < skill.custo_energia || remaining > 0;
      status.textContent = !unlocked ? `Nv. ${skill.nivel_minimo}` : remaining > 0 ? `${Math.ceil(remaining / 1000)}s` : "Pronta";
    }
    if (elements["shield-text"]) elements["shield-text"].textContent = number(skillState.shield ?? currentPlayer?.shield ?? 0);
  }

  function updatePlayer(player) {
    currentPlayer = player;
    elements["player-level"].textContent = player.level;
    elements["health-text"].textContent = `${number(player.health)} / ${number(player.maxHealth)}`;
    elements["energy-text"].textContent = `${number(player.energy)} / ${number(player.maxEnergy)}`;
    elements["health-fill"].style.width = `${Math.max(0, Math.min(100, player.health / player.maxHealth * 100))}%`;
    elements["energy-fill"].style.width = `${Math.max(0, Math.min(100, player.energy / player.maxEnergy * 100))}%`;
    elements["xp-text"].textContent = player.level >= 100 ? "Nível máximo" : `${number(player.experienceCurrent)} / ${number(player.experienceNext)}`;
    elements["pending-points"].textContent = player.pendingAttributePoints;
    for (const attribute of ["forca", "agilidade", "intelecto", "vitalidade"]) {
      elements[`attr-${attribute}`].textContent = player[attribute];
    }
    elements["stat-attack-physical"].textContent = number(player.attackPhysical);
    elements["stat-attack-arcane"].textContent = number(player.attackArcane);
    elements["stat-defense"].textContent = number(player.defense);
    elements["stat-critical-dodge"].textContent = `${percent(player.critical)} / ${percent(player.dodge)}`;
    elements["auto-attack-button"].textContent = `Ataque automático: ${player.autoAttack ? "ligado" : "desligado"}`;
    elements["auto-collect-button"].textContent = `Coleta automática: ${player.autoCollect ? "ligada" : "desligada"}`;
    elements["auto-attack-button"].classList.toggle("enabled", player.autoAttack);
    elements["auto-collect-button"].classList.toggle("enabled", player.autoCollect);
    elements["auto-attack-button"].disabled = player.dead;
    elements["auto-collect-button"].disabled = player.dead;
    elements["attack-button"].disabled = player.dead;
    document.querySelectorAll(".attribute-add").forEach((button) => {
      button.disabled = player.pendingAttributePoints <= 0 || player.inCombat || player.dead;
    });
    skillState.shield = player.shield;
    skillState.shieldUntil = player.shieldUntil;
    professionState.autoGather = player.autoGather;
    updateSkills();
    updateProfessions();
    updateTravelStatus();
  }

  function setTarget(name) {
    elements["target-name"].textContent = name || "Sem alvo";
  }

  function message(text) {
    elements["action-message"].textContent = text;
  }

  function itemButton(text, action, instanceId) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.addEventListener("click", () => send(action, { instanceId }));
    return button;
  }

  function itemDetails(item) {
    const details = [];
    if (item.itemType === "equipment") details.push(`Nv. ${item.itemLevel}`, item.rarity);
    if (item.quantity > 1) details.push(`× ${item.quantity}`);
    for (const [key, value] of Object.entries(item.bonuses ?? {})) {
      details.push(`${bonusNames[key] ?? key} +${number(value)}${key.includes("percentual") ? "%" : ""}`);
    }
    return details.join(" · ");
  }

  function setInventory({ capacity, used, items }) {
    elements["inventory-capacity"].textContent = `${used} / ${capacity}`;
    elements["equipment-list"].replaceChildren();
    elements["inventory-list"].replaceChildren();
    for (const [slot, label] of Object.entries(slotNames)) {
      const row = document.createElement("div");
      row.className = "equipment-row";
      const item = items.find((candidate) => candidate.equippedSlot === slot);
      const text = document.createElement("span");
      text.textContent = item ? `${label}: ${item.name}` : `${label}: vazio`;
      row.append(text);
      if (item) row.append(itemButton("Remover", "unequip", item.instanceId));
      elements["equipment-list"].append(row);
    }
    const inventoryItems = items.filter((item) => !item.equippedSlot);
    if (!inventoryItems.length) {
      const empty = document.createElement("p");
      empty.className = "empty-inventory";
      empty.textContent = "Nenhum item no inventário.";
      elements["inventory-list"].append(empty);
      return;
    }
    for (const item of inventoryItems) {
      const row = document.createElement("div");
      row.className = `inventory-row rarity-${item.rarity}`;
      const text = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = item.name;
      const details = document.createElement("small");
      details.textContent = itemDetails(item);
      text.append(title, details);
      row.append(text);
      if (item.itemType === "equipment") row.append(itemButton("Equipar", "equip", item.instanceId));
      elements["inventory-list"].append(row);
    }
  }

  function showRest(report) {
    pendingRest = report;
    elements["rest-content"].replaceChildren();
    const summary = document.createElement("p");
    summary.textContent = `${formatDuration(report.durationSeconds)} de descanso · ${report.experience} XP · ${report.levelsGained} nível(is)`;
    elements["rest-content"].append(summary);
    if (report.items?.length) {
      const list = document.createElement("ul");
      for (const item of report.items) {
        const line = document.createElement("li");
        line.textContent = `${item.name} × ${item.quantity}`;
        list.append(line);
      }
      elements["rest-content"].append(list);
    }
    if (report.omitted) {
      const omitted = document.createElement("p");
      omitted.textContent = `${report.omitted} item(ns) omitido(s) por falta de espaço.`;
      elements["rest-content"].append(omitted);
    }
    elements["rest-modal"].hidden = false;
  }

  function setSkillState(state) {
    skillState = state;
    updateSkills();
  }

  function updateProfessions() {
    const selected = professionState.professions.find((profession) => profession.id === professionState.selectedProfessionId);
    for (const [id, button] of professionButtons) {
      const profession = professionState.professions.find((candidate) => candidate.id === id);
      button.classList.toggle("enabled", id === professionState.selectedProfessionId);
      button.textContent = `${professionsData.profissoes.find((candidate) => candidate.id === id).nome}${profession ? ` · Nv. ${profession.level}` : ""}`;
    }
    elements["profession-details"].replaceChildren();
    if (selected) {
      for (const text of [`XP: ${selected.current} / ${selected.next}`, `Ferramenta: tier ${selected.toolTier}`]) {
        const row = document.createElement("div");
        row.textContent = text;
        elements["profession-details"].append(row);
      }
    }
    elements["auto-gather-button"].textContent = `Coleta de recursos: ${professionState.autoGather ? "ligada" : "desligada"}`;
    elements["auto-gather-button"].classList.toggle("enabled", professionState.autoGather);
    elements["auto-gather-button"].disabled = !currentPlayer || currentPlayer.level < 5 || currentPlayer.dead;
    elements["upgrade-tool-button"].disabled = !selected || selected.toolTier >= 4;
    elements["gathering-status"].textContent = professionState.gathering
      ? `Coletando... ${Math.max(0, Math.ceil((professionState.gathering.completeAt - Date.now()) / 1000))}s`
      : "";
  }

  function setProfessionState(state) {
    professionState = state;
    updateProfessions();
  }

  function updateTravelStatus() {
    for (const [mapId, button] of travelButtons) button.disabled = !currentPlayer || currentPlayer.level < 5 || currentPlayer.mapId === mapId || Boolean(travelState.channel);
    elements["travel-status"].textContent = travelState.channel
      ? `Canalizando viagem... ${Math.max(0, Math.ceil((travelState.channel.completeAt - Date.now()) / 1000))}s`
      : travelState.cooldownUntil > Date.now() ? `Recarga: ${Math.ceil((travelState.cooldownUntil - Date.now()) / 1000)}s` : "";
  }

  function setTravelState(state) {
    travelState = state;
    elements["fast-travel-list"].replaceChildren();
    travelButtons.clear();
    for (const map of worldData.mapas.filter((candidate) => state.attunedMaps.includes(candidate.id))) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = map.nome;
      button.addEventListener("click", () => send("fastTravel", { destination: map.id }));
      elements["fast-travel-list"].append(button);
      travelButtons.set(map.id, button);
    }
    updateTravelStatus();
  }

  setInterval(() => {
    updateSkills();
    updateProfessions();
    updateTravelStatus();
  }, 250);
  return { updatePlayer, setTarget, message, setInventory, showRest, setSkillState, setProfessionState, setTravelState };
}
