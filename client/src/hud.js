import skillsData from "../../data/skills.json";
import professionsData from "../../data/profissoes.json";
import worldData from "../../data/mundo.json";
import clansData from "../../data/clans.json";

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
    "fast-travel-list", "travel-status", "currency-text",
    "group-invite-name", "group-invite-button", "group-invites", "group-members",
    "market-offers", "mail-form", "mail-recipient", "mail-body", "mail-eteritas", "mail-list",
    "daily-day", "daily-claim-button", "daily-status", "class-current",
    "npc-dialog-title", "npc-service", "npc-dialog-text", "npc-shop", "mission-list",
    "clan-name", "clan-tag", "clan-create-button", "clan-invite-name", "clan-invite-button", "clan-invites", "clan-members",
  ].map((id) => [id, document.getElementById(id)]));
  let currentPlayer = null;
  let currentInventoryItems = [];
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
  elements["group-invite-button"].addEventListener("click", () => {
    send("groupInvite", { characterName: elements["group-invite-name"].value });
    elements["group-invite-name"].value = "";
  });
  document.querySelectorAll("[data-class-id]").forEach((button) => button.addEventListener("click", () => send("chooseClass", { classId: button.dataset.classId })));
  elements["clan-create-button"].addEventListener("click", () => send("clanCreate", { name: elements["clan-name"].value, tag: elements["clan-tag"].value, description: "" }));
  elements["clan-invite-button"].addEventListener("click", () => send("clanInvite", { characterName: elements["clan-invite-name"].value }));
  elements["daily-claim-button"].addEventListener("click", () => send("dailyClaim", {}));
  elements["mail-form"].addEventListener("submit", (event) => {
    event.preventDefault();
    send("mailSend", {
      recipientName: elements["mail-recipient"].value,
      body: elements["mail-body"].value,
      eteritas: Number(elements["mail-eteritas"].value),
      items: [],
    });
    elements["mail-body"].value = "";
  });
  elements["auto-gather-button"].addEventListener("click", () => send("toggleAutoGather", { enabled: !professionState.autoGather }));
  elements["upgrade-tool-button"].addEventListener("click", () => send("upgradeTool", { professionId: professionState.selectedProfessionId }));
  const skills = [
    ...skillsData.funcoes.find((role) => role.id === "aventureiro").skills,
    ...clansData.skills.map((skill) => ({ ...skill, tempo_recarga_segundos: skill.recarga_segundos })),
  ];
  const skillButtons = new Map();

  for (const [index, skill] of skills.entries()) {
    const row = document.createElement("li");
    const hotkey = document.createElement("span");
    hotkey.className = "skill-icon";
    hotkey.textContent = index < 6 ? String(index + 1) : "C";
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
    const skill = Number(event.key) <= 6 ? skills[Number(event.key) - 1] : null;
    if (!skill || !currentPlayer) return;
    event.preventDefault();
    send("skill", { skillId: skill.id, targetId: currentPlayer.targetId || null });
  });

  function updateSkills() {
    const now = Date.now();
    for (const [skillId, { row, button, status, skill }] of skillButtons) {
      const unlocked = currentPlayer && currentPlayer.level >= skill.nivel_minimo && (skillState.availableSkills ?? skills.slice(0, 6).map((entry) => entry.id)).includes(skillId);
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
    elements["currency-text"].textContent = player.eteritas;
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

  function actionButton(text, handler, className = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.className = className;
    button.addEventListener("click", handler);
    return button;
  }

  function itemButton(text, action, instanceId) {
    return actionButton(text, () => send(action, { instanceId }));
  }

  function itemDetails(item) {
    const details = [];
    if (item.itemType === "equipment") details.push(`Nv. ${item.itemLevel}`, item.rarity, `+${item.refineLevel ?? 0}`);
    if (item.sockets?.length) details.push(`${item.sockets.length} gema(s)`);
    if (item.quantity > 1) details.push(`× ${item.quantity}`);
    for (const [key, value] of Object.entries(item.bonuses ?? {})) {
      details.push(`${bonusNames[key] ?? key} +${number(value)}${key.includes("percentual") ? "%" : ""}`);
    }
    return details.join(" · ");
  }

  function equipmentActions(row, item) {
    row.append(actionButton("Refinar", () => send("refine", { instanceId: item.instanceId })));
    const gem = currentInventoryItems.find((candidate) => !candidate.equippedSlot && /^gema_de_.+_t[123]$/.test(candidate.itemId));
    if (gem) row.append(actionButton("Gema", () => send("insertGem", { instanceId: item.instanceId, gemInstanceId: gem.instanceId })));
    if (item.sockets?.length) row.append(actionButton("Remover gema", () => send("removeGem", { instanceId: item.instanceId, itemId: item.sockets.at(-1) })));
  }

  function setInventory({ capacity, used, items }) {
    currentInventoryItems = items;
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
      if (item) {
        row.append(itemButton("Remover", "unequip", item.instanceId));
        equipmentActions(row, item);
      }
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
      if (item.itemType === "equipment") {
        row.append(itemButton("Equipar", "equip", item.instanceId));
        equipmentActions(row, item);
      }
      if (item.itemType === "consumable") row.append(actionButton("Usar", () => send("useItem", { instanceId: item.instanceId })));
      if (/^gema_de_.+_t[123]$/.test(item.itemId)) row.append(actionButton("Fundir", () => send("fuseGems", { itemId: item.itemId })));
      row.append(actionButton("Anunciar", () => {
        const unitPrice = Number(window.prompt("Preço por unidade em Eteritas:", "100"));
        if (Number.isInteger(unitPrice) && unitPrice > 0) send("marketPublish", { instanceId: item.instanceId, quantity: item.itemType === "material" ? item.quantity : 1, unitPrice });
      }));
      row.append(actionButton("Correio", () => {
        const recipientName = window.prompt("Nome do destinatário:");
        if (recipientName) send("mailSend", { recipientName, body: "Item em anexo", eteritas: 0, items: [{ instanceId: item.instanceId, quantity: item.itemType === "material" ? item.quantity : 1 }] });
      }));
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
    elements["class-current"].textContent = state.classId === "aventureiro" ? "Aventureiro" : clansData.classes.catalogo.find((entry) => entry.id === state.classId)?.nome ?? state.classId;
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

  function setGroupState(state) {
    elements["group-invites"].replaceChildren();
    elements["group-members"].replaceChildren();
    for (const invite of state.invites) {
      const row = document.createElement("div");
      row.textContent = `${invite.inviterName} convidou você`;
      row.append(actionButton("Aceitar", () => send("groupAccept", { inviteId: invite.id }), "social-action"));
      elements["group-invites"].append(row);
    }
    if (!state.group) return;
    for (const member of state.group.members) {
      const row = document.createElement("div");
      row.className = "equipment-row";
      const name = document.createElement("span");
      name.textContent = `${member.name}${member.id === state.group.leaderId ? " (líder)" : ""}`;
      row.append(name);
      if (currentPlayer?.characterId === state.group.leaderId && member.id !== state.group.leaderId) {
        row.append(actionButton("Remover", () => send("groupRemove", { characterId: member.id }), "social-action"));
        row.append(actionButton("Liderar", () => send("groupTransfer", { characterId: member.id }), "social-action"));
      }
      elements["group-members"].append(row);
    }
    elements["group-members"].append(actionButton("Sair do grupo", () => send("groupLeave", {}), "social-action"));
  }

  function setMarketState(state) {
    elements["market-offers"].replaceChildren();
    for (const offer of state.offers) {
      const row = document.createElement("div");
      row.className = "inventory-row";
      const text = document.createElement("span");
      text.textContent = `${offer.item.name} × ${offer.quantity} · ${offer.unitPrice} E · ${offer.sellerName}`;
      row.append(text);
      row.append(actionButton(offer.sellerId === currentPlayer?.characterId ? "Cancelar" : "Comprar", () => {
        send(offer.sellerId === currentPlayer?.characterId ? "marketCancel" : "marketBuy", { offerId: offer.id });
      }));
      elements["market-offers"].append(row);
    }
  }

  function setMailState(state) {
    elements["mail-list"].replaceChildren();
    for (const mail of state.messages) {
      const row = document.createElement("div");
      row.className = "inventory-row";
      const text = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = `${mail.senderName}: ${mail.body || "Sem mensagem"}`;
      const details = document.createElement("small");
      details.textContent = `${mail.eteritas} Eteritas · ${mail.attachments.length} anexo(s)`;
      text.append(title, details);
      row.append(text);
      if (mail.eteritas > 0 || mail.attachments.length) row.append(actionButton("Retirar", () => send("mailWithdraw", { mailId: mail.id })));
      else row.append(actionButton("Apagar", () => send("mailDelete", { mailId: mail.id })));
      elements["mail-list"].append(row);
    }
  }

  function setDailyState(state) {
    elements["daily-day"].textContent = `Dia ${state.day}`;
    elements["daily-claim-button"].disabled = !state.available;
    elements["daily-status"].textContent = state.pending ? "Recompensa pendente por falta de espaço." : state.available ? "Disponível" : "Retirada hoje";
  }

  function setClanState(state) {
    elements["clan-invites"].replaceChildren();
    elements["clan-members"].replaceChildren();
    for (const invite of state.invites) {
      const row = document.createElement("div");
      row.textContent = `Convite de ${invite.clanName}`;
      row.append(actionButton("Aceitar", () => send("clanAccept", { inviteId: invite.id }), "social-action"));
      elements["clan-invites"].append(row);
    }
    if (!state.clan) return;
    for (const member of state.clan.members) {
      const row = document.createElement("div");
      row.className = "equipment-row";
      const text = document.createElement("span");
      text.textContent = `${member.name} · ${member.role}`;
      row.append(text);
      if (state.clan.role === "lider" && member.role !== "lider") {
        row.append(actionButton(member.role === "oficial" ? "Rebaixar" : "Promover", () => send("clanRole", { characterId: member.character_id, role: member.role === "oficial" ? "membro" : "oficial" }), "social-action"));
        row.append(actionButton("Liderar", () => send("clanTransfer", { characterId: member.character_id }), "social-action"));
      }
      if ((state.clan.role === "lider" && member.role !== "lider") || (state.clan.role === "oficial" && member.role === "membro")) {
        row.append(actionButton("Remover", () => send("clanRemove", { characterId: member.character_id }), "social-action"));
      }
      elements["clan-members"].append(row);
    }
    if (state.clan.role === "lider") {
      elements["clan-members"].append(actionButton("Editar descrição", () => {
        const description = window.prompt("Descrição do clã:", state.clan.description);
        if (description !== null) send("clanDescription", { description });
      }, "social-action"));
      elements["clan-members"].append(actionButton("Dissolver clã", () => send("clanDissolve", {}), "social-action"));
    } else elements["clan-members"].append(actionButton("Sair do clã", () => send("clanLeave", {}), "social-action"));
  }

  function setNpcState({ npc, serviceMessage, salePrices = {} }) {
    elements["npc-dialog-title"].textContent = npc.nome;
    elements["npc-service"].textContent = serviceMessage;
    elements["npc-dialog-text"].textContent = `${npc.falas.saudacao} ${npc.falas.dicas.join(" ")}`;
    elements["npc-shop"].replaceChildren();
    for (const offer of npc.loja) {
      const row = document.createElement("div");
      row.className = "inventory-row";
      const text = document.createElement("span");
      text.textContent = `${offer.item_id.replaceAll("_", " ")} · ${offer.preco_eteritas} E`;
      row.append(text);
      row.append(actionButton("Comprar", () => send("shopBuy", { npcId: npc.id, itemId: offer.item_id, quantity: 1 })));
      elements["npc-shop"].append(row);
    }
    for (const item of currentInventoryItems.filter((candidate) => !candidate.equippedSlot && salePrices[candidate.instanceId] > 0)) {
      const row = document.createElement("div");
      row.className = "inventory-row";
      const text = document.createElement("span");
      text.textContent = `${item.name} × ${item.quantity} · ${salePrices[item.instanceId]} E/un.`;
      row.append(text);
      row.append(actionButton("Vender", () => {
        const quantity = item.itemType === "equipment" || item.quantity === 1 ? 1 : Number(window.prompt("Quantidade para vender:", "1"));
        if (Number.isInteger(quantity) && quantity > 0) send("shopSell", { npcId: npc.id, instanceId: item.instanceId, quantity });
      }));
      elements["npc-shop"].append(row);
    }
  }

  function setMissionState({ missions }) {
    elements["mission-list"].replaceChildren();
    for (const mission of missions.filter((entry) => entry.status !== "completed" && (entry.available || entry.status === "active"))) {
      const row = document.createElement("div");
      row.className = "inventory-row";
      const text = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = `${mission.name} · Nv. ${mission.level}`;
      const details = document.createElement("small");
      details.textContent = mission.objectives.map((objective) => `${objective.tipo}: ${objective.current ?? 0}/${objective.quantidade}`).join(" · ");
      text.append(title, details);
      row.append(text);
      if (mission.available) row.append(actionButton("Aceitar", () => send("missionAccept", { missionId: mission.id })));
      elements["mission-list"].append(row);
    }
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
  return { updatePlayer, setTarget, message, setInventory, showRest, setSkillState, setProfessionState, setTravelState, setGroupState, setMarketState, setMailState, setDailyState, setClanState, setNpcState, setMissionState };
}
