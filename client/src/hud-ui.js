const panelElements = new Map();
const dockButtons = new Map();

let activePanel = null;
let chatOpen = false;
let unreadChat = 0;
let lastChatCount = 0;
let openerElement = null;
let npcAutoOpenArmed = false;
let npcLastContent = "";

const panelBackdrop = document.getElementById("panel-backdrop");
const panelClose = document.getElementById("panel-close");
const chatPanel = document.getElementById("chat-panel");
const chatBubble = document.getElementById("chat-bubble");
const chatInput = document.getElementById("chat-input");
const chatForm = document.getElementById("chat-form");
const chatCloseButton = document.getElementById("chat-close-button");

function setupPanels() {
  document.querySelectorAll(".hud-panel[data-panel]").forEach((panelEl) => {
    panelElements.set(panelEl.dataset.panel, panelEl);
  });

  document.querySelectorAll(".dock-btn[data-panel-target]").forEach((button) => {
    const key = button.dataset.panelTarget;
    dockButtons.set(key, button);
    button.addEventListener("click", () => {
      if (key === "chat") {
        if (chatOpen) closeChat();
        else openChat();
        return;
      }
      togglePanel(key, button);
    });
  });

  document.querySelectorAll("[data-panel-target]").forEach((el) => {
    if (el.classList.contains("dock-btn")) return;
    el.addEventListener("click", () => {
      const key = el.dataset.panelTarget;
      if (!panelElements.has(key)) return;
      if (activePanel === key) closePanel();
      else openPanel(key, el);
    });
  });

  panelBackdrop?.addEventListener("click", closePanel);
  panelClose?.addEventListener("click", closePanel);

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const target = event.target;
    if (target?.id === "chat-input" || target?.closest?.("#auth-screen, #rest-modal")) return;
    if (activePanel) {
      closePanel();
      return;
    }
    if (chatOpen) closeChat();
  });

  const game = document.getElementById("game");
  if (game) {
    game.addEventListener("pointerdown", () => {
      if (chatOpen && document.activeElement !== chatInput) closeChat();
    });
  }

  syncDockState();
}

function openPanel(key, source = null) {
  const panelEl = panelElements.get(key);
  if (!panelEl) return;

  if (chatOpen) closeChat(false);

  if (activePanel && activePanel !== key) hidePanel(activePanel);

  activePanel = key;
  openerElement = source || openerElement;

  const panelCloseHome = panelEl.querySelector(".panel-head-slot");
  if (panelClose && panelCloseHome) {
    panelCloseHome.appendChild(panelClose);
    panelClose.hidden = false;
  }

  panelEl.hidden = false;
  positionPanel(panelEl);
  if (panelBackdrop) panelBackdrop.hidden = false;

  syncDockState();
  panelEl.querySelector(".hud-panel-body")?.scrollTo({ top: 0 });
}

function closePanel() {
  if (!activePanel) return;
  hidePanel(activePanel);
  activePanel = null;
  if (panelBackdrop) panelBackdrop.hidden = true;
  if (panelClose) panelClose.hidden = true;
  syncDockState();
  openerElement?.focus?.({ preventScroll: true });
  openerElement = null;
}

function hidePanel(key) {
  const panelEl = panelElements.get(key);
  if (panelEl) panelEl.hidden = true;
}

function togglePanel(key, source) {
  if (activePanel === key) closePanel();
  else openPanel(key, source);
}

function syncDockState() {
  dockButtons.forEach((button, key) => {
    const isActive = key === "chat" ? chatOpen : activePanel === key;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-expanded", String(isActive));
  });
}

function positionPanel(panelEl) {
  if (!panelEl) return;
  if (window.innerWidth <= 900) {
    panelEl.style.removeProperty("top");
    panelEl.style.removeProperty("max-height");
    return;
  }
  const topbar = document.querySelector(".hud-topbar");
  if (!topbar) return;
  const topbarBottom = Math.round(topbar.getBoundingClientRect().bottom);
  const top = Math.max(76, topbarBottom + 10);
  const maxHeight = Math.max(220, window.innerHeight - top - 12);
  panelEl.style.top = `${top}px`;
  panelEl.style.maxHeight = `${maxHeight}px`;
}

function setupChat() {
  if (!chatBubble || !chatPanel) return;

  chatBubble.addEventListener("click", openChat);
  chatCloseButton?.addEventListener("click", closeChat);
  chatInput?.addEventListener("click", (event) => event.stopPropagation());
  chatForm?.addEventListener("click", (event) => event.stopPropagation());

  const messages = document.getElementById("chat-messages");
  if (!messages) return;
  lastChatCount = messages.children.length;
  updateChatPreview(messages);

  const observer = new MutationObserver((records) => {
    const count = messages.children.length;
    const trimmed = count < lastChatCount;
    if (!chatOpen) {
      if (trimmed) {
        unreadChat = 0;
      } else {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node.nodeType !== 1) continue;
            const author = node.querySelector?.("strong")?.textContent.trim() ?? "";
            if (author !== "Sistema:") unreadChat += 1;
          }
        }
      }
    }
    lastChatCount = count;
    updateUnreadBadge();
    updateChatPreview(messages);
  });
  observer.observe(messages, { childList: true });
}

function openChat() {
  if (!chatPanel || !chatBubble) return;
  if (activePanel) closePanel();
  chatOpen = true;
  unreadChat = 0;
  chatPanel.hidden = false;
  chatBubble.hidden = true;
  updateUnreadBadge();
  syncDockState();
  const messages = document.getElementById("chat-messages");
  if (messages) messages.scrollTop = messages.scrollHeight;
  chatInput?.focus({ preventScroll: true });
}

function closeChat(focusBubble = true) {
  if (!chatOpen || !chatPanel || !chatBubble) return;
  chatOpen = false;
  chatPanel.hidden = true;
  chatBubble.hidden = false;
  syncDockState();
  if (focusBubble) chatBubble.focus({ preventScroll: true });
}

function updateUnreadBadge() {
  const countText = unreadChat > 99 ? "99+" : String(unreadChat);
  const badge = document.getElementById("chat-unread-badge");
  if (badge) {
    badge.hidden = unreadChat <= 0;
    badge.textContent = countText;
  }
  const dockBadge = document.querySelector('.dock-badge[data-badge="chat"]');
  if (dockBadge) {
    dockBadge.hidden = unreadChat <= 0;
    dockBadge.textContent = countText;
  }
}

function updateChatPreview(messages) {
  const preview = document.getElementById("chat-bubble-preview");
  if (!preview) return;
  const last = messages.lastElementChild;
  const text = last?.textContent?.trim() ?? "";
  preview.textContent = text || "Nenhuma mensagem ainda.";
}

function setupXpBar() {
  const xpText = document.getElementById("xp-text");
  const xpFill = document.getElementById("xp-fill");
  if (!xpText || !xpFill) return;

  const update = () => {
    const match = xpText.textContent.match(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/);
    if (!match) {
      xpFill.style.width = "100%";
      return;
    }
    const current = Number(match[1].replace(",", "."));
    const total = Number(match[2].replace(",", "."));
    const percent = total > 0 ? Math.max(0, Math.min(100, (current / total) * 100)) : 0;
    xpFill.style.width = `${percent.toFixed(1)}%`;
  };

  update();
  new MutationObserver(update).observe(xpText, {
    childList: true,
    characterData: true,
    subtree: true,
  });
}

function setupBadges() {
  const rules = {
    character: { target: "#pending-points", read: (el) => Number(el.textContent) || 0 },
    skills: { target: "#skills-list", read: (el) => el.querySelectorAll("li.available").length },
    inventory: { target: "#inventory-list", read: (el) => el.querySelectorAll(".inventory-row").length },
    daily: { target: "#daily-claim-button", read: (el) => (!el.disabled && !el.hidden ? 1 : 0) },
    missions: { target: "#mission-list", read: (el) => el.querySelectorAll(".inventory-row").length },
    clan: { target: "#clan-invites", read: (el) => el.querySelectorAll(".inventory-row, .invite-row, button").length },
    group: { target: "#group-invites", read: (el) => el.querySelectorAll(".inventory-row, .invite-row, button").length },
    market: { target: "#market-offers", read: (el) => el.querySelectorAll(".inventory-row").length },
    mail: { target: "#mail-list", read: (el) => el.querySelectorAll(".inventory-row").length },
  };

  Object.entries(rules).forEach(([key, rule]) => {
    const target = document.querySelector(rule.target);
    const badge = document.querySelector(`.dock-badge[data-badge="${key}"]`);
    if (!target || !badge) return;
    const update = () => {
      const count = rule.read(target);
      badge.hidden = !count;
      badge.textContent = count > 99 ? "99+" : String(count);
    };
    update();
    new MutationObserver(update).observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
  });
}

function setupNpcAutoOpen() {
  const npcText = document.getElementById("npc-dialog-text");
  const npcTitle = document.getElementById("npc-dialog-title");
  const npcPanel = panelElements.get("npc");
  if (!npcText || !npcPanel) return;

  const readContent = () => `${npcTitle?.textContent.trim() || ""}\u0000${npcText.textContent.trim()}`;
  npcLastContent = readContent();

  const maybeOpen = () => {
    const content = readContent();
    if (content === npcLastContent) return;
    npcLastContent = content;
    const title = npcTitle?.textContent.trim() || "";
    const body = npcText.textContent.trim();
    const hasContent = Boolean(body) || (Boolean(title) && title !== "NPC");
    if (!npcAutoOpenArmed || !hasContent) return;
    if (activePanel === "npc" || !npcPanel.hidden) return;
    openPanel("npc", openerElement);
  };

  const observer = new MutationObserver(maybeOpen);
  observer.observe(npcText, { childList: true, characterData: true, subtree: true });
  if (npcTitle) observer.observe(npcTitle, { childList: true, characterData: true, subtree: true });

  window.setTimeout(() => {
    npcLastContent = readContent();
    npcAutoOpenArmed = true;
  }, 2500);
}

function setupHudUi() {
  setupPanels();
  setupChat();
  setupXpBar();
  setupBadges();
  setupNpcAutoOpen();

  window.addEventListener("resize", () => {
    if (activePanel) positionPanel(panelElements.get(activePanel));
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", setupHudUi, { once: true });
} else {
  setupHudUi();
}

export { openPanel, closePanel, openChat, closeChat };
