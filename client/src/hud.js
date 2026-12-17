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
    "player-level", "attr-forca", "attr-agilidade", "attr-intelecto", "attr-vitalidade",
    "stat-attack-physical", "stat-attack-arcane", "stat-defense", "stat-critical-dodge",
    "auto-attack-button", "auto-collect-button", "attack-button", "target-name", "action-message",
    "inventory-capacity", "equipment-list", "inventory-list", "rest-modal", "rest-content", "rest-close-button",
  ].map((id) => [id, document.getElementById(id)]));
  let currentPlayer = null;
  let pendingRest = null;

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

  return { updatePlayer, setTarget, message, setInventory, showRest };
}
