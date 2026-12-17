import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Client } from "@colyseus/sdk";
import { xpTotalForLevel } from "./game-rules.js";

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function waitFor(predicate, message, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = predicate();
    if (value) return value;
    await delay(40);
  }
  throw new Error(`Tempo esgotado: ${message}`);
}

async function api(base, route, { method = "GET", token = null, body = null } = {}) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  assert.ok(response.ok, `${route}: ${data.error ?? response.status}`);
  return data;
}

async function createAccount(base, username, characterName) {
  const registration = await api(base, "/api/register", {
    method: "POST",
    body: { username, password: "senha-segura" },
  });
  const created = await api(base, "/api/characters", {
    method: "POST",
    token: registration.token,
    body: { name: characterName, appearance: {} },
  });
  return { token: registration.token, character: created.character };
}

function ownPlayer(room) {
  return room.state?.players?.get(room.sessionId);
}

test("fluxo real de treino, combate, equipamento e Descanso", { timeout: 45000 }, async () => {
  const port = 27000 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const testDirectory = path.resolve("data", `.integration-${process.pid}-${Date.now()}`);
  mkdirSync(testDirectory, { recursive: true });
  const databasePath = path.join(testDirectory, "jogo.sqlite");
  const server = spawn(process.execPath, ["src/index.js"], {
    cwd: path.resolve("."),
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_PATH: databasePath,
      BACKUP_DIR: path.join(testDirectory, "backups"),
      PUBLIC_ORIGIN: "http://localhost:5173",
      SESSION_SECRET: "integration-secret-with-at-least-32-characters",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let serverErrors = "";
  server.stdout.on("data", (chunk) => { serverErrors += chunk.toString(); });
  server.stderr.on("data", (chunk) => { serverErrors += chunk.toString(); });
  const rooms = [];
  const registerRoom = (room) => {
    room.onMessage("*", () => {});
    rooms[rooms.length] = room;
  };
  let database;
  try {
    await waitFor(() => server.exitCode !== null ? false : true, "processo iniciado");
    await waitFor(() => serverErrors.includes("Servidor Colyseus rodando"), "servidor ouvindo");
    assert.equal(server.exitCode, null, serverErrors);
    const health = await api(base, "/health");
    assert.equal(health.status, "ok");
    assert.equal(typeof health.version, "string");
    assert.deepEqual(Object.keys(health).sort(), ["status", "version"]);
    const allowedOrigin = await fetch(`${base}/api/characters`, { method: "OPTIONS", headers: { Origin: "http://localhost:5173" } });
    assert.equal(allowedOrigin.status, 204);
    assert.equal(allowedOrigin.headers.get("access-control-allow-origin"), "http://localhost:5173");
    const rejectedOrigin = await fetch(`${base}/api/characters`, { headers: { Origin: "https://origem.invalid" } });
    assert.equal(rejectedOrigin.status, 403);
    const malformedJson = await fetch(`${base}/api/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
    assert.equal(malformedJson.status, 400);
    assert.ok(!(await malformedJson.text()).includes("at "));

    const trainingUsername = `treino${Date.now()}`.slice(0, 16);
    const trainingAccount = await createAccount(base, trainingUsername, "Treinador Teste");
    const previousToken = trainingAccount.token;
    const replacementLogin = await api(base, "/api/login", { method: "POST", body: { username: trainingUsername, password: "senha-segura" } });
    trainingAccount.token = replacementLogin.token;
    const previousSession = await fetch(`${base}/api/characters`, { headers: { Authorization: `Bearer ${previousToken}` } });
    assert.equal(previousSession.status, 401);
    const currentSession = await fetch(`${base}/api/characters`, { headers: { Authorization: `Bearer ${trainingAccount.token}` } });
    assert.equal(currentSession.status, 200);
    const trainingClient = new Client(`ws://127.0.0.1:${port}`);
    const trainingRoom = await trainingClient.joinOrCreate("mundo", {
      sessionToken: trainingAccount.token,
      characterId: trainingAccount.character.id,
    });
    registerRoom(trainingRoom);
    for (const type of ["inventory", "xp", "combat"]) trainingRoom.onMessage(type, () => {});
    await waitFor(() => ownPlayer(trainingRoom), "estado inicial do treinador");
    assert.equal(ownPlayer(trainingRoom).level, 1);
    await delay(300);
    trainingRoom.send("move", { mapId: "vilarejo_raiz_serena", x: 640, y: 528, flipX: false });
    await waitFor(() => ownPlayer(trainingRoom).y === 528, "movimento até o treino");
    trainingRoom.send("target", { targetId: "eco_de_treino" });
    trainingRoom.send("toggleAutoAttack", { enabled: true });
    await waitFor(() => ownPlayer(trainingRoom).experienceTotal >= 10, "XP do Eco de Treino");
    trainingRoom.send("toggleAutoAttack", { enabled: false });
    assert.equal(ownPlayer(trainingRoom).mapId, "vilarejo_raiz_serena");

    const combatAccount = await createAccount(base, `combate${Date.now()}`.slice(0, 16), "Combatente Teste");
    database = new DatabaseSync(databasePath);
    database.exec("PRAGMA busy_timeout = 5000");
    assert.equal(database.prepare("PRAGMA user_version").get().user_version, 1);
    assert.equal(database.prepare("PRAGMA journal_mode").get().journal_mode, "wal");
    database.prepare(`
      UPDATE characters SET level = 5, experience_total = 2000,
        attributes_json = ?, health = 500, energy = 200,
        map_id = 'bosque_dos_sussurros', last_common_map_id = 'bosque_dos_sussurros', x = 112, y = 784
      WHERE id = ?
    `).run(JSON.stringify({ forca: 100, agilidade: 5, intelecto: 5, vitalidade: 100 }), combatAccount.character.id);
    database.prepare(`
      INSERT INTO inventory_items(instance_id, character_id, item_id, item_type, name, quantity,
        item_level, rarity, slot, bonuses_json, equipped_slot, created_at, updated_at)
      VALUES ('item-integracao', ?, 'lamina_ressonante', 'equipment', 'Lâmina Ressonante', 1,
        5, 'comum', 'arma', '{"ataque_fisico":100,"ataque_arcano":100}', NULL, 1, 1)
    `).run(combatAccount.character.id);

    const combatClient = new Client(`ws://127.0.0.1:${port}`);
    const combatRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(combatRoom);
    const inventories = [];
    const restReports = [];
    const skillStates = [];
    const actionErrors = [];
    const professionStates = [];
    const travelStates = [];
    combatRoom.onMessage("inventory", (inventory) => inventories.push(inventory));
    combatRoom.onMessage("travelState", (state) => travelStates.push(state));
    combatRoom.onMessage("professionState", (state) => professionStates.push(state));
    combatRoom.onMessage("skillState", (state) => skillStates.push(state));
    combatRoom.onMessage("restReport", (report) => restReports.push(report));
    for (const type of ["combat", "xp", "dropSpawn", "positionCorrection", "mapChange"]) combatRoom.onMessage(type, () => {});
    combatRoom.onMessage("actionError", (error) => actionErrors.push(error));
    await waitFor(() => ownPlayer(combatRoom), "estado inicial do combatente");
    assert.equal(ownPlayer(combatRoom).x, 112);
    assert.equal(ownPlayer(combatRoom).y, 784);
    await waitFor(() => trainingRoom.state.players.get(combatRoom.sessionId)?.mapId === "bosque_dos_sussurros", "segundo cliente visível no multiplayer");
    const attackBefore = ownPlayer(combatRoom).attackPhysical;
    combatRoom.send("equip", { instanceId: "item-integracao" });
    await waitFor(() => ownPlayer(combatRoom).attackPhysical > attackBefore, "bônus do equipamento");
    assert.ok(inventories.at(-1).items.find((item) => item.instanceId === "item-integracao").equippedSlot);

    combatRoom.send("target", { targetId: "surgimento_raposa_de_bruma_1" });
    const energyBeforeSkill = ownPlayer(combatRoom).energy;
    combatRoom.send("skill", { skillId: "seta_prismatica", targetId: "surgimento_raposa_de_bruma_1" });
    await waitFor(() => skillStates.at(-1)?.cooldowns.seta_prismatica > Date.now(), `execução da Seta Prismática: ${actionErrors.at(-1)?.message ?? ""}`);
    await waitFor(() => ownPlayer(combatRoom).energy < energyBeforeSkill, "consumo de energia da skill");
    combatRoom.send("toggleAutoAttack", { enabled: true });
    await waitFor(() => ownPlayer(combatRoom).experienceTotal > 2000, "XP de monstro comum");
    assert.equal(combatRoom.state.monsters.get("surgimento_raposa_de_bruma_1").alive, false);
    combatRoom.send("toggleAutoAttack", { enabled: false });
    await waitFor(() => !ownPlayer(combatRoom).inCombat, "saída do combate para coletar");
    await delay(600);
    combatRoom.send("move", { mapId: "bosque_dos_sussurros", x: 304, y: 784, flipX: false });
    await waitFor(() => ownPlayer(combatRoom).x === 304 && ownPlayer(combatRoom).y === 784, "movimento até o recurso");
    combatRoom.send("toggleAutoGather", { enabled: true });
    await waitFor(() => professionStates.at(-1)?.professions.find((profession) => profession.id === "herborismo")?.experienceTotal >= 25, "XP de herborismo", 12000);
    await waitFor(() => combatRoom.state.gatheringNodes.get("no_folha_bosque").available === false, "consumo do ponto de coleta");
    combatRoom.send("toggleAutoGather", { enabled: false });
    combatRoom.send("travel", { destination: "clareira_ancestral" });
    await delay(200);
    assert.equal(ownPlayer(combatRoom).mapId, "bosque_dos_sussurros");
    await delay(1100);
    combatRoom.send("move", { mapId: "bosque_dos_sussurros", x: 128, y: 736, flipX: false });
    await waitFor(() => ownPlayer(combatRoom).x === 128 && ownPlayer(combatRoom).y === 736, "aproximação do portal");
    await delay(1100);
    combatRoom.send("move", { mapId: "bosque_dos_sussurros", x: 32, y: 672, flipX: false });
    await waitFor(() => ownPlayer(combatRoom).x === 32 && ownPlayer(combatRoom).y === 672, "movimento até o portal");
    combatRoom.send("travel", { destination: "vilarejo_raiz_serena" });
    await waitFor(() => ownPlayer(combatRoom).mapId === "vilarejo_raiz_serena", "viagem validada pelo servidor");
    combatRoom.send("fastTravel", { destination: "bosque_dos_sussurros" });
    await waitFor(() => ownPlayer(combatRoom).mapId === "bosque_dos_sussurros", "viagem rápida canalizada", 8000);
    assert.ok(travelStates.at(-1).cooldownUntil > Date.now());

    await combatRoom.leave();
    rooms.splice(rooms.indexOf(combatRoom), 1);
    database.prepare("UPDATE characters SET disconnected_at = ?, activity_reference_json = ? WHERE id = ?").run(
      Date.now() - 3600_000,
      JSON.stringify({ activity: "combat", mapId: "bosque_dos_sussurros", recentKills: [], recentTraining: [], windowSeconds: 0 }),
      combatAccount.character.id,
    );
    const experienceBeforeRest = database.prepare("SELECT experience_total FROM characters WHERE id = ?").get(combatAccount.character.id).experience_total;
    const restedRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(restedRoom);
    restedRoom.onMessage("inventory", (inventory) => inventories.push(inventory));
    restedRoom.onMessage("restReport", (report) => restReports.push(report));
    await waitFor(() => restReports.length > 0, "relatório do Descanso");
    await waitFor(() => ownPlayer(restedRoom)?.experienceTotal > experienceBeforeRest, "XP offline aplicado");
    const experienceAfterRest = ownPlayer(restedRoom).experienceTotal;
    restedRoom.send("ackRest", {});
    await waitFor(() => !database.prepare("SELECT rest_report_json FROM characters WHERE id = ?").get(combatAccount.character.id).rest_report_json, "relatório confirmado");
    assert.ok(ownPlayer(restedRoom).level > 5);
    assert.ok(experienceAfterRest > experienceBeforeRest);
    await restedRoom.leave();
    rooms.splice(rooms.indexOf(restedRoom), 1);

    database.prepare(`
      UPDATE characters SET level = 62, experience_total = ?, attributes_json = ?, health = 5000,
        map_id = 'fortaleza_do_trovao', last_common_map_id = 'fortaleza_do_trovao', x = 752, y = 912
      WHERE id = ?
    `).run(
      xpTotalForLevel(62),
      JSON.stringify({ forca: 11000, agilidade: 5, intelecto: 5, vitalidade: 100 }),
      combatAccount.character.id,
    );
    const bossRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(bossRoom);
    const bossTelegraphs = [];
    const bossAbilityEvents = [];
    bossRoom.onMessage("inventory", (inventory) => inventories.push(inventory));
    bossRoom.onMessage("skillState", (state) => skillStates.push(state));
    bossRoom.onMessage("bossTelegraph", (event) => bossTelegraphs.push(event));
    bossRoom.onMessage("combat", (event) => {
      if (event.abilityId && event.abilityId !== "ataque_basico") bossAbilityEvents.push(event);
    });
    for (const type of ["combat", "xp", "dropSpawn", "dropRemove", "loot", "actionError", "positionCorrection", "mapChange"]) bossRoom.onMessage(type, () => {});
    await waitFor(() => ownPlayer(bossRoom), "estado antes do chefe");
    await waitFor(() => bossTelegraphs.length > 0, "telegráfico do chefe", 8000);
    await waitFor(() => bossAbilityEvents.length > 0, "execução da habilidade do chefe", 5000);
    bossRoom.send("toggleAutoCollect", { enabled: true });
    bossRoom.send("target", { targetId: "surgimento_arconte_do_trovao_1" });
    bossRoom.send("toggleAutoAttack", { enabled: true });
    await waitFor(() => inventories.at(-1)?.items.some((item) => item.itemId === "nucleo_do_trovao"), "coleta automática dos drops garantidos");
    await waitFor(() => bossRoom.state.monsters.get("surgimento_arconte_do_trovao_1").alive === false, "morte do chefe sincronizada");
    assert.ok(skillStates.at(-1).cooldowns.coro_da_fratura > Date.now());
    assert.ok(database.prepare("SELECT boss_id FROM boss_defeats WHERE character_id = ? AND boss_id = 'arconte_do_trovao'").get(combatAccount.character.id));
    await bossRoom.leave();
    rooms.splice(rooms.indexOf(bossRoom), 1);
    database.prepare("UPDATE characters SET map_id = 'vilarejo_raiz_serena', x = 640, y = 480, eteritas = 100000, daily_cycle_day = 3 WHERE id = ?").run(combatAccount.character.id);
    database.prepare("UPDATE character_professions SET level = 10 WHERE character_id = ? AND profession_id = 'herborismo'").run(combatAccount.character.id);
    database.prepare(`INSERT INTO inventory_items(instance_id, character_id, item_id, item_type, name, quantity,
      item_level, rarity, slot, bonuses_json, base_bonuses_json, refine_level, sockets_json, equipped_slot, created_at, updated_at)
      VALUES ('gem-integration', ?, 'gema_de_lamina_t1', 'material', 'Gema de Lâmina T1', 9,
      0, 'comum', NULL, '{}', '{}', 0, '[]', NULL, 1, 1)`).run(combatAccount.character.id);
    const toolRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(toolRoom);
    const dailyStates = [];
    toolRoom.onMessage("professionState", (state) => professionStates.push(state));
    toolRoom.onMessage("inventory", (inventory) => inventories.push(inventory));
    toolRoom.onMessage("skillState", (state) => skillStates.push(state));
    toolRoom.onMessage("dailyState", (state) => dailyStates.push(state));
    await waitFor(() => ownPlayer(toolRoom), "estado antes do aprimoramento");
    toolRoom.send("upgradeTool", { professionId: "herborismo" });
    await waitFor(() => professionStates.at(-1)?.professions.find((profession) => profession.id === "herborismo")?.toolTier === 2, "ferramenta tier 2");
    assert.ok(!inventories.at(-1).items.some((item) => item.itemId === "nucleo_do_trovao"));
    const rareEquipment = inventories.at(-1).items.find((item) => item.itemType === "equipment" && ["raro", "epico"].includes(item.rarity));
    toolRoom.send("refine", { instanceId: rareEquipment.instanceId });
    await waitFor(() => inventories.at(-1)?.items.find((item) => item.instanceId === rareEquipment.instanceId)?.refineLevel === 1, "refino +1");
    toolRoom.send("insertGem", { instanceId: rareEquipment.instanceId, gemInstanceId: "gem-integration" });
    await waitFor(() => inventories.at(-1)?.items.find((item) => item.instanceId === rareEquipment.instanceId)?.sockets.length === 1, "encaixe de gema");
    toolRoom.send("removeGem", { instanceId: rareEquipment.instanceId, itemId: "gema_de_lamina_t1" });
    await waitFor(() => inventories.at(-1)?.items.find((item) => item.instanceId === rareEquipment.instanceId)?.sockets.length === 0, "remoção de gema");
    toolRoom.send("fuseGems", { itemId: "gema_de_lamina_t1" });
    await waitFor(() => inventories.at(-1)?.items.some((item) => item.itemId === "gema_de_lamina_t2"), "fusão de gemas");
    toolRoom.send("dailyClaim", {});
    await waitFor(() => dailyStates.at(-1)?.day === 4 && !dailyStates.at(-1)?.available, "recompensa diária");
    const offeredItem = inventories.at(-1).items.find((item) => item.itemId === "folha_luminescente" && !item.equippedSlot);
    await trainingRoom.leave();
    rooms.splice(rooms.indexOf(trainingRoom), 1);
    database.prepare("UPDATE characters SET level = 20, experience_total = 133000, eteritas = 100000, map_id = 'vilarejo_raiz_serena', x = 640, y = 480 WHERE id = ?")
      .run(trainingAccount.character.id);
    const socialRoom = await trainingClient.joinOrCreate("mundo", {
      sessionToken: trainingAccount.token,
      characterId: trainingAccount.character.id,
    });
    registerRoom(socialRoom);
    const groupStates = [];
    const marketStates = [];
    const mailStates = [];
    socialRoom.onMessage("groupState", (state) => groupStates.push(state));
    socialRoom.onMessage("marketState", (state) => marketStates.push(state));
    socialRoom.onMessage("mailState", (state) => mailStates.push(state));
    socialRoom.onMessage("inventory", (inventory) => inventories.push(inventory));
    await waitFor(() => ownPlayer(socialRoom), "conta social conectada");
    toolRoom.send("groupInvite", { characterName: "Treinador Teste" });
    await waitFor(() => groupStates.at(-1)?.invites.length > 0, "convite de grupo");
    socialRoom.send("groupAccept", { inviteId: groupStates.at(-1).invites[0].id });
    await waitFor(() => groupStates.at(-1)?.group?.members.length === 2, "grupo com dois membros");

    toolRoom.send("marketPublish", { instanceId: offeredItem.instanceId, quantity: 1, unitPrice: 10 });
    await waitFor(() => marketStates.at(-1)?.offers.length > 0, "oferta publicada");
    const offerId = marketStates.at(-1).offers[0].id;
    socialRoom.send("marketBuy", { offerId });
    await waitFor(() => mailStates.at(-1)?.messages.some((mail) => mail.attachments.length > 0), "item comprado no correio");
    const purchasedMail = mailStates.at(-1).messages.find((mail) => mail.attachments.length > 0);
    socialRoom.send("mailWithdraw", { mailId: purchasedMail.id });
    await waitFor(() => inventories.at(-1)?.items.some((item) => item.itemId === "folha_luminescente"), "retirada do anexo");
    toolRoom.send("mailSend", { recipientName: "Treinador Teste", body: "Teste", eteritas: 25, items: [] });
    await waitFor(() => mailStates.at(-1)?.messages.some((mail) => mail.eteritas === 25), "moeda no correio");
    const currencyMail = mailStates.at(-1).messages.find((mail) => mail.eteritas === 25);
    const balanceBeforeMail = ownPlayer(socialRoom).eteritas;
    socialRoom.send("mailWithdraw", { mailId: currencyMail.id });
    await waitFor(() => ownPlayer(socialRoom).eteritas === balanceBeforeMail + 25, "retirada de Eteritas");
    await socialRoom.leave();
    rooms.splice(rooms.indexOf(socialRoom), 1);
    const clanStates = [];
    toolRoom.onMessage("clanState", (state) => clanStates.push(state));
    toolRoom.send("clanCreate", { name: "Clã de Teste", tag: "TST", description: "Teste" });
    await waitFor(() => clanStates.at(-1)?.clan?.role === "lider", "criação de clã");
    toolRoom.onMessage("actionError", (error) => actionErrors.push(error));
    toolRoom.send("groupLeave", {});
    actionErrors.length = 0;
    toolRoom.send("chooseClass", { classId: "caminhante_prismatico" });
    await waitFor(() => database.prepare("SELECT class_id FROM characters WHERE id = ?").get(combatAccount.character.id).class_id === "caminhante_prismatico", `escolha de classe: ${actionErrors.at(-1)?.message ?? ""}`);
    assert.ok(skillStates.some((state) => state.classId === "caminhante_prismatico"));
    await toolRoom.leave();
    rooms.splice(rooms.indexOf(toolRoom), 1);
    database.prepare("UPDATE characters SET map_id = 'bosque_dos_sussurros', x = 112, y = 784 WHERE id = ?").run(combatAccount.character.id);
    const classRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(classRoom);
    classRoom.onMessage("skillState", (state) => skillStates.push(state));
    await waitFor(() => ownPlayer(classRoom), "estado da classe no Bosque");
    classRoom.send("target", { targetId: "surgimento_raposa_de_bruma_1" });
    classRoom.send("skill", { skillId: "tiro_de_horizonte", targetId: "surgimento_raposa_de_bruma_1" });
    await waitFor(() => (JSON.parse(database.prepare("SELECT skill_cooldowns_json FROM characters WHERE id = ?").get(combatAccount.character.id).skill_cooldowns_json).tiro_de_horizonte ?? 0) > Date.now(), "skill de classe");
    await classRoom.leave();
    rooms.splice(rooms.indexOf(classRoom), 1);
    database.prepare("UPDATE characters SET map_id = 'vilarejo_raiz_serena', x = 112, y = 496 WHERE id = ?").run(combatAccount.character.id);
    const npcRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(npcRoom);
    const missionStates = [];
    const npcStates = [];
    npcRoom.onMessage("missionState", (state) => missionStates.push(state));
    npcRoom.onMessage("npcState", (state) => npcStates.push(state));
    await waitFor(() => ownPlayer(npcRoom), "estado do tutorial");
    npcRoom.send("missionAccept", { missionId: "tutorial_ressonancia" });
    npcRoom.send("npcInteract", { npcId: "guia_vilarejo" });
    await waitFor(() => npcStates.length > 0, "diálogo com o guia");
    await npcRoom.leave();
    rooms.splice(rooms.indexOf(npcRoom), 1);
    database.prepare("UPDATE characters SET map_id = 'bosque_dos_sussurros', x = 112, y = 784 WHERE id = ?").run(combatAccount.character.id);
    const visitRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(visitRoom);
    await waitFor(() => ownPlayer(visitRoom), "visita ao Bosque para o tutorial");
    await waitFor(() => database.prepare("SELECT status FROM character_missions WHERE character_id = ? AND mission_id = 'tutorial_ressonancia'").get(combatAccount.character.id)?.status === "completed", "tutorial concluído");
    await visitRoom.leave();
    rooms.splice(rooms.indexOf(visitRoom), 1);

    database.prepare("UPDATE characters SET map_id = 'vilarejo_raiz_serena', x = 336, y = 336 WHERE id = ?").run(combatAccount.character.id);
    const shopRoom = await combatClient.joinOrCreate("mundo", {
      sessionToken: combatAccount.token,
      characterId: combatAccount.character.id,
    });
    registerRoom(shopRoom);
    shopRoom.onMessage("inventory", (inventory) => inventories.push(inventory));
    shopRoom.onMessage("actionError", (error) => actionErrors.push(error));
    await waitFor(() => ownPlayer(shopRoom), "estado da loja");
    shopRoom.send("npcInteract", { npcId: "mercador_vilarejo" });
    shopRoom.send("shopBuy", { npcId: "mercador_vilarejo", itemId: "pocao_vida_pequena", quantity: 1 });
    await waitFor(() => inventories.at(-1)?.items.some((item) => item.itemType === "consumable" && item.itemId === "pocao_vida_pequena"), "compra de poção");
    const potion = inventories.at(-1).items.find((item) => item.itemId === "pocao_vida_pequena");
    shopRoom.send("useItem", { instanceId: potion.instanceId });
    await waitFor(() => database.prepare("SELECT consumable_cooldown_until FROM characters WHERE id = ?").get(combatAccount.character.id).consumable_cooldown_until > Date.now(), "uso de poção");
    await waitFor(() => {
      const current = inventories.at(-1)?.items.find((item) => item.instanceId === potion.instanceId);
      return potion.quantity === 1 ? !current : current?.quantity === potion.quantity - 1;
    }, "poção consumida no inventário");
    const freeSlots = 30 - inventories.at(-1).used;
    const balanceBeforeFill = ownPlayer(shopRoom).eteritas;
    if (freeSlots > 0) {
      shopRoom.send("shopBuy", { npcId: "mercador_vilarejo", itemId: "lamina_ressonante", quantity: freeSlots });
      await waitFor(() => inventories.at(-1)?.used === 30 && ownPlayer(shopRoom).eteritas === balanceBeforeFill - freeSlots * 100, "inventário preenchido pela loja");
    }
    const balanceBeforeRejectedPurchase = ownPlayer(shopRoom).eteritas;
    actionErrors.length = 0;
    shopRoom.send("shopBuy", { npcId: "mercador_vilarejo", itemId: "lamina_ressonante", quantity: 1 });
    await waitFor(() => actionErrors.at(-1)?.message === "Inventário cheio.", "compra rejeitada por inventário cheio");
    await delay(150);
    assert.equal(ownPlayer(shopRoom).eteritas, balanceBeforeRejectedPurchase);
    assert.equal(inventories.at(-1).used, 30);
    const soldItem = inventories.at(-1).items.find((item) => item.itemId === "lamina_ressonante" && !item.equippedSlot);
    const balanceBeforeSale = ownPlayer(shopRoom).eteritas;
    shopRoom.send("shopSell", { npcId: "mercador_vilarejo", instanceId: soldItem.instanceId, quantity: 1 });
    await waitFor(() => inventories.at(-1)?.used === 29 && ownPlayer(shopRoom).eteritas === balanceBeforeSale + 1, "venda de equipamento ao NPC");
    assert.ok(!inventories.at(-1).items.some((item) => item.instanceId === soldItem.instanceId));
    await shopRoom.leave();
    rooms.splice(rooms.indexOf(shopRoom), 1);
  } finally {
    for (const room of rooms) {
      try { await room.leave(); } catch { /* já desconectado */ }
    }
    if (database) database.close();
    server.kill();
    await delay(150);
    if (server.exitCode === null) server.kill("SIGKILL");
    rmSync(testDirectory, { recursive: true, force: true });
    assert.equal(serverErrors.includes("Uncaught"), false, serverErrors);
  }
});
