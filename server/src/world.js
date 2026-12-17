import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { MapSchema, Schema, type } from "@colyseus/schema";
import { Room } from "colyseus";
import {
  BASIC_ATTACK_INTERVAL_MS,
  INVENTORY_CAPACITY,
  PLAYER_SPEED,
  TILE_SIZE,
  calculateDerivedStats,
  calculateMonsterStats,
  distanceInTiles,
  experienceProgress,
  generateEquipment,
  levelForExperience,
  resolveDamage,
  xpTotalForLevel,
} from "./game-rules.js";
import { calculateOfflineRest, mergeRestReports } from "./rest.js";
import { adventurerSkills, skillDamage, skillHealing, skillShield } from "./skill-rules.js";
import { collectionSeconds, gatheringNodeById, professionLevelForExperience, professionProgress, professionTotalForLevel } from "./profession-rules.js";
import { MAX_ETERITAS, eteritaForMonster, marketPublicationFee, marketSaleTax, npcPurchasePrice } from "./social-rules.js";
import { equipmentBonuses, gemDefinition, refinementCost } from "./equipment-rules.js";

const loadData = (name) => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const mapsData = loadData("mapas");
const worldData = loadData("mundo");
const monstersData = loadData("monstros");
const inventoryData = loadData("inventario");
const personagemData = loadData("personagem");
const travelData = loadData("viagem");
const skillsData = loadData("skills");
const professionsData = loadData("profissoes");
const refinementData = loadData("refino");
const clansData = loadData("clans");
const npcsData = loadData("npcs");
const missionsData = loadData("missoes");
const allMissions = [missionsData.tutorial, ...missionsData.campanha, ...missionsData.missoes_faccoes, ...missionsData.diarias];
const missionsById = new Map(allMissions.map((mission) => [mission.id, mission]));
const adventureSkills = adventurerSkills(skillsData);
const skillsById = new Map([...adventureSkills, ...clansData.skills].map((skill) => [skill.id, skill]));
const mapsById = new Map(mapsData.mapas.map((map) => [map.id, map]));
const worldMapsById = new Map(worldData.mapas.map((map) => [map.id, map]));
const species = [...monstersData.catalogo.comuns, ...monstersData.catalogo.chefes];
const speciesById = new Map(species.map((monster) => [monster.id, monster]));
const initialMap = mapsData.mapas[0];
const CHAT_LIMIT = 160;
const TRAINING_POSITION = { x: 640, y: 560 };
const EQUIPMENT_SLOTS = new Set(inventoryData.equipamento.slots);
const ATTRIBUTE_IDS = new Set(["forca", "agilidade", "intelecto", "vitalidade"]);

class Player extends Schema {
  constructor() {
    super();
    this.name = "";
    this.characterId = "";
    this.appearance = "";
    this.mapId = "";
    this.targetId = "";
    this.x = 0;
    this.y = 0;
    this.flipX = false;
    this.level = 1;
    this.experienceTotal = 0;
    this.experienceCurrent = 0;
    this.experienceNext = 100;
    this.health = 0;
    this.maxHealth = 0;
    this.energy = 0;
    this.maxEnergy = 0;
    this.pendingAttributePoints = 0;
    this.eteritas = 0;
    this.autoAttack = false;
    this.autoCollect = false;
    this.autoGather = false;
    this.dead = false;
    this.inCombat = false;
    this.respawnAt = 0;
    this.protectionUntil = 0;
    this.attackPhysical = 0;
    this.attackArcane = 0;
    this.defense = 0;
    this.critical = 0;
    this.dodge = 0;
    this.forca = 5;
    this.agilidade = 5;
    this.intelecto = 5;
    this.vitalidade = 5;
    this.shield = 0;
    this.shieldUntil = 0;
    this.rootedUntil = 0;
    this.slowedUntil = 0;
    this.slowPercent = 0;
  }
}

for (const field of ["name", "characterId", "appearance", "mapId", "targetId"]) type("string")(Player.prototype, field);
for (const field of [
  "x", "y", "level", "experienceTotal", "experienceCurrent", "experienceNext",
  "health", "maxHealth", "energy", "maxEnergy", "pendingAttributePoints", "eteritas",
  "respawnAt", "protectionUntil", "attackPhysical", "attackArcane", "defense",
  "critical", "dodge", "forca", "agilidade", "intelecto", "vitalidade", "shield", "shieldUntil",
  "rootedUntil", "slowedUntil", "slowPercent",
]) type("number")(Player.prototype, field);
for (const field of ["flipX", "autoAttack", "autoCollect", "autoGather", "dead", "inCombat"]) type("boolean")(Player.prototype, field);

class Monster extends Schema {
  constructor() {
    super();
    this.speciesId = "";
    this.name = "";
    this.mapId = "";
    this.x = 0;
    this.y = 0;
    this.spawnX = 0;
    this.spawnY = 0;
    this.health = 0;
    this.maxHealth = 0;
    this.level = 1;
    this.rank = "comum";
    this.alive = true;
    this.respawnAt = 0;
    this.targetId = "";
    this.abilityId = "";
    this.abilityUntil = 0;
  }
}

for (const field of ["speciesId", "name", "mapId", "rank", "targetId", "abilityId"]) type("string")(Monster.prototype, field);
for (const field of ["x", "y", "spawnX", "spawnY", "health", "maxHealth", "level", "respawnAt", "abilityUntil"]) type("number")(Monster.prototype, field);
type("boolean")(Monster.prototype, "alive");

class GatheringNode extends Schema {
  constructor() {
    super();
    this.professionId = "";
    this.itemId = "";
    this.mapId = "";
    this.x = 0;
    this.y = 0;
    this.available = true;
    this.respawnAt = 0;
  }
}
for (const field of ["professionId", "itemId", "mapId"]) type("string")(GatheringNode.prototype, field);
for (const field of ["x", "y", "respawnAt"]) type("number")(GatheringNode.prototype, field);
type("boolean")(GatheringNode.prototype, "available");

class WorldState extends Schema {
  constructor() {
    super();
    this.players = new MapSchema();
    this.monsters = new MapSchema();
    this.gatheringNodes = new MapSchema();
  }
}
type({ map: Player })(WorldState.prototype, "players");
type({ map: Monster })(WorldState.prototype, "monsters");
type({ map: GatheringNode })(WorldState.prototype, "gatheringNodes");

function parseJson(value, fallback = null) {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}

function pointInsideObstacle(map, x, y, radius = 0) {
  return map.obstaculos.some((obstacle) => (
    x + radius > obstacle.x * TILE_SIZE
    && x - radius < (obstacle.x + obstacle.largura) * TILE_SIZE
    && y + radius > obstacle.y * TILE_SIZE
    && y - radius < (obstacle.y + obstacle.altura) * TILE_SIZE
  ));
}

function canOccupy(map, x, y, radius = 8) {
  return Number.isFinite(x) && Number.isFinite(y)
    && x - radius >= 0 && y - radius >= 0
    && x + radius <= map.tamanho.largura * TILE_SIZE
    && y + radius <= map.tamanho.altura * TILE_SIZE
    && !pointInsideObstacle(map, x, y, radius);
}

function isNearPortal(map, connection, player) {
  const horizontal = connection.borda === "norte" || connection.borda === "sul";
  const width = horizontal ? TILE_SIZE * 5 : TILE_SIZE;
  const height = horizontal ? TILE_SIZE : TILE_SIZE * 5;
  const worldWidth = map.tamanho.largura * TILE_SIZE;
  const worldHeight = map.tamanho.altura * TILE_SIZE;
  const x = connection.borda === "leste" ? worldWidth - TILE_SIZE : horizontal ? worldWidth / 2 - width / 2 : 0;
  const y = connection.borda === "sul" ? worldHeight - TILE_SIZE : !horizontal ? worldHeight / 2 - height / 2 : 0;
  const tolerance = 36;
  return player.x >= x - tolerance && player.x <= x + width + tolerance
    && player.y >= y - tolerance && player.y <= y + height + tolerance;
}

function hasLineOfSight(map, first, second) {
  const distance = Math.hypot(second.x - first.x, second.y - first.y);
  const steps = Math.max(1, Math.ceil(distance / 16));
  for (let index = 1; index < steps; index += 1) {
    const ratio = index / steps;
    const x = first.x + (second.x - first.x) * ratio;
    const y = first.y + (second.y - first.y) * ratio;
    if (pointInsideObstacle(map, x, y)) return false;
  }
  return true;
}

function rowToItem(row) {
  return {
    instanceId: row.instance_id,
    itemId: row.item_id,
    itemType: row.item_type,
    name: row.name,
    quantity: row.quantity,
    itemLevel: row.item_level,
    rarity: row.rarity,
    slot: row.slot,
    bonuses: parseJson(row.bonuses_json, {}),
    baseBonuses: parseJson(row.base_bonuses_json, parseJson(row.bonuses_json, {})),
    refineLevel: row.refine_level ?? 0,
    sockets: parseJson(row.sockets_json, []),
    equippedSlot: row.equipped_slot,
  };
}

function publicItem(item) {
  return {
    instanceId: item.instanceId,
    itemId: item.itemId,
    itemType: item.itemType,
    name: item.name,
    quantity: item.quantity,
    itemLevel: item.itemLevel,
    rarity: item.rarity,
    slot: item.slot,
    bonuses: item.bonuses,
    effect: item.effect,
    refineLevel: item.refineLevel ?? 0,
    sockets: item.sockets ?? [],
    equippedSlot: item.equippedSlot,
  };
}

export class WorldRoom extends Room {
  onCreate(options) {
    this.db = options.db;
    this.getSessionAccount = options.getSessionAccount;
    this.ensureGameplayTables();
    this.activeAccounts = new Map();
    this.characterSessions = new Map();
    this.monsterRuntime = new Map();
    this.drops = new Map();
    this.setState(new WorldState());
    this.setPatchRate(100);
    this.spawnWorldMonsters();

    this.clock.setInterval(() => this.tick(Date.now()), 100);
    this.clock.setInterval(() => {
      for (const sessionId of this.characterSessions.keys()) this.saveCharacter(sessionId);
      this.expireMarketOffers(Date.now());
    }, 5000);

    this.onMessage("move", (client, data) => this.handleMove(client.sessionId, data));
    this.onMessage("travel", (client, data) => this.handleTravel(client.sessionId, data));
    this.onMessage("fastTravel", (client, data) => this.startFastTravel(client.sessionId, data?.destination));
    this.onMessage("target", (client, data) => this.handleTarget(client.sessionId, data));
    this.onMessage("attack", (client, data) => this.tryPlayerAttack(client.sessionId, data?.targetId, false));
    this.onMessage("skill", (client, data) => this.trySkill(client.sessionId, data?.skillId, { targetId: data?.targetId }));
    this.onMessage("toggleAutoAttack", (client, data) => this.toggleAutoAttack(client.sessionId, data));
    this.onMessage("toggleAutoCollect", (client, data) => this.toggleAutoCollect(client.sessionId, data));
    this.onMessage("toggleAutoGather", (client, data) => this.toggleAutoGather(client.sessionId, data));
    this.onMessage("selectProfession", (client, data) => this.selectProfession(client.sessionId, data?.professionId));
    this.onMessage("gather", (client, data) => this.startGathering(client.sessionId, data?.nodeId, false));
    this.onMessage("upgradeTool", (client, data) => this.upgradeTool(client.sessionId, data?.professionId));
    this.onMessage("groupInvite", (client, data) => this.groupInvite(client.sessionId, data?.characterName));
    this.onMessage("groupAccept", (client, data) => this.groupAccept(client.sessionId, data?.inviteId));
    this.onMessage("groupLeave", (client) => this.groupLeave(client.sessionId));
    this.onMessage("groupRemove", (client, data) => this.groupRemove(client.sessionId, data?.characterId));
    this.onMessage("groupTransfer", (client, data) => this.groupTransfer(client.sessionId, data?.characterId));
    this.onMessage("marketPublish", (client, data) => this.marketPublish(client.sessionId, data));
    this.onMessage("marketBuy", (client, data) => this.marketBuy(client.sessionId, data?.offerId));
    this.onMessage("marketCancel", (client, data) => this.marketCancel(client.sessionId, data?.offerId));
    this.onMessage("mailSend", (client, data) => this.mailSend(client.sessionId, data));
    this.onMessage("mailWithdraw", (client, data) => this.mailWithdraw(client.sessionId, data?.mailId));
    this.onMessage("mailDelete", (client, data) => this.mailDelete(client.sessionId, data?.mailId));
    this.onMessage("refine", (client, data) => this.refineItem(client.sessionId, data?.instanceId));
    this.onMessage("insertGem", (client, data) => this.insertGem(client.sessionId, data));
    this.onMessage("removeGem", (client, data) => this.removeGem(client.sessionId, data));
    this.onMessage("fuseGems", (client, data) => this.fuseGems(client.sessionId, data?.itemId));
    this.onMessage("dailyClaim", (client) => this.claimDaily(client.sessionId));
    this.onMessage("chooseClass", (client, data) => this.chooseClass(client.sessionId, data?.classId));
    this.onMessage("clanCreate", (client, data) => this.clanCreate(client.sessionId, data));
    this.onMessage("clanInvite", (client, data) => this.clanInvite(client.sessionId, data?.characterName));
    this.onMessage("clanAccept", (client, data) => this.clanAccept(client.sessionId, data?.inviteId));
    this.onMessage("clanLeave", (client) => this.clanLeave(client.sessionId));
    this.onMessage("clanRemove", (client, data) => this.clanRemove(client.sessionId, data?.characterId));
    this.onMessage("clanRole", (client, data) => this.clanRole(client.sessionId, data));
    this.onMessage("clanDescription", (client, data) => this.clanDescription(client.sessionId, data?.description));
    this.onMessage("clanTransfer", (client, data) => this.clanTransfer(client.sessionId, data?.characterId));
    this.onMessage("clanDissolve", (client) => this.clanDissolve(client.sessionId));
    this.onMessage("npcInteract", (client, data) => this.npcInteract(client.sessionId, data?.npcId));
    this.onMessage("shopBuy", (client, data) => this.shopBuy(client.sessionId, data));
    this.onMessage("shopSell", (client, data) => this.shopSell(client.sessionId, data));
    this.onMessage("useItem", (client, data) => this.useConsumable(client.sessionId, data?.instanceId));
    this.onMessage("missionAccept", (client, data) => this.acceptMission(client.sessionId, data?.missionId));
    this.onMessage("allocateAttribute", (client, data) => this.allocateAttribute(client.sessionId, data));
    this.onMessage("collect", (client, data) => this.collectDrop(client.sessionId, data?.dropId, false));
    this.onMessage("equip", (client, data) => this.equipItem(client.sessionId, data?.instanceId));
    this.onMessage("unequip", (client, data) => this.unequipItem(client.sessionId, data?.instanceId));
    this.onMessage("ackRest", (client) => {
      const session = this.characterSessions.get(client.sessionId);
      if (!session) return;
      this.db.prepare("UPDATE characters SET rest_report_json = NULL WHERE id = ?").run(session.characterId);
    });
    this.onMessage("chat", (client, text) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof text !== "string") return;
      const message = text.trim().slice(0, CHAT_LIMIT);
      if (!message) return;
      this.broadcast("chat", { playerId: client.sessionId, name: player.name, text: message });
    });
  }

  ensureGameplayTables() {
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS inventory_items (
        instance_id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        item_level INTEGER NOT NULL DEFAULT 0,
        rarity TEXT NOT NULL DEFAULT 'comum',
        slot TEXT,
        bonuses_json TEXT NOT NULL DEFAULT '{}',
        equipped_slot TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS inventory_character_idx ON inventory_items(character_id);
      CREATE TABLE IF NOT EXISTS boss_defeats (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        boss_id TEXT NOT NULL,
        defeated_at INTEGER NOT NULL,
        PRIMARY KEY(character_id, boss_id)
      );
      CREATE TABLE IF NOT EXISTS character_missions (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        mission_id TEXT NOT NULL,
        daily_key TEXT NOT NULL DEFAULT 'unica',
        status TEXT NOT NULL,
        progress_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY(character_id, mission_id, daily_key)
      );
      CREATE TABLE IF NOT EXISTS clans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        tag TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL DEFAULT '',
        leader_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS clan_members (
        clan_id TEXT NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
        character_id TEXT NOT NULL UNIQUE REFERENCES characters(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'membro',
        PRIMARY KEY(character_id)
      );
      CREATE TABLE IF NOT EXISTS clan_invites (
        id TEXT PRIMARY KEY,
        clan_id TEXT NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
        inviter_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        invitee_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS clan_audit (
        id TEXT PRIMARY KEY,
        clan_id TEXT NOT NULL REFERENCES clans(id) ON DELETE CASCADE,
        actor_character_id TEXT NOT NULL,
        action TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS game_groups (
        id TEXT PRIMARY KEY,
        leader_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS group_members (
        group_id TEXT NOT NULL REFERENCES game_groups(id) ON DELETE CASCADE,
        character_id TEXT NOT NULL UNIQUE REFERENCES characters(id) ON DELETE CASCADE,
        PRIMARY KEY(character_id)
      );
      CREATE TABLE IF NOT EXISTS group_invites (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES game_groups(id) ON DELETE CASCADE,
        inviter_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        invitee_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS market_offers (
        id TEXT PRIMARY KEY,
        seller_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        seller_account_id TEXT NOT NULL,
        item_json TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price INTEGER NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        buyer_character_id TEXT
      );
      CREATE TABLE IF NOT EXISTS mail_messages (
        id TEXT PRIMARY KEY,
        sender_character_id TEXT,
        recipient_character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        body TEXT NOT NULL,
        eteritas INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        expires_at INTEGER,
        read_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS mail_attachments (
        id TEXT PRIMARY KEY,
        mail_id TEXT NOT NULL REFERENCES mail_messages(id) ON DELETE CASCADE,
        item_json TEXT NOT NULL,
        quantity INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS character_map_attunements (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        map_id TEXT NOT NULL,
        attuned_at INTEGER NOT NULL,
        PRIMARY KEY(character_id, map_id)
      );
      CREATE TABLE IF NOT EXISTS character_professions (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        profession_id TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 1,
        experience_total INTEGER NOT NULL DEFAULT 0,
        tool_tier INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY(character_id, profession_id)
      );
    `);
    const characterColumns = new Set(this.db.prepare("PRAGMA table_info(characters)").all().map((column) => column.name));
    const newColumns = {
      skill_cooldowns_json: "TEXT",
      shield_value: "REAL NOT NULL DEFAULT 0",
      shield_expires_at: "INTEGER NOT NULL DEFAULT 0",
      auto_gather: "INTEGER NOT NULL DEFAULT 0",
      selected_profession_id: "TEXT NOT NULL DEFAULT 'herborismo'",
      selected_node_id: "TEXT",
      travel_cooldown_until: "INTEGER NOT NULL DEFAULT 0",
      eteritas: "INTEGER NOT NULL DEFAULT 0",
      daily_cycle_day: "INTEGER NOT NULL DEFAULT 1",
      daily_last_claim: "TEXT",
      daily_pending_json: "TEXT",
      class_id: "TEXT NOT NULL DEFAULT 'aventureiro'",
      class_changed_at: "INTEGER NOT NULL DEFAULT 0",
      consumable_cooldown_until: "INTEGER NOT NULL DEFAULT 0",
    };
    for (const [name, definition] of Object.entries(newColumns)) {
      if (!characterColumns.has(name)) this.db.exec(`ALTER TABLE characters ADD COLUMN ${name} ${definition}`);
    }
    const itemColumns = new Set(this.db.prepare("PRAGMA table_info(inventory_items)").all().map((column) => column.name));
    const newItemColumns = {
      refine_level: "INTEGER NOT NULL DEFAULT 0",
      sockets_json: "TEXT NOT NULL DEFAULT '[]'",
      base_bonuses_json: "TEXT",
    };
    for (const [name, definition] of Object.entries(newItemColumns)) {
      if (!itemColumns.has(name)) this.db.exec(`ALTER TABLE inventory_items ADD COLUMN ${name} ${definition}`);
    }
    this.db.exec("UPDATE inventory_items SET base_bonuses_json = bonuses_json WHERE base_bonuses_json IS NULL");
  }

  spawnWorldMonsters() {
    const echo = new Monster();
    echo.speciesId = "eco_de_treino";
    echo.name = "Eco de Treino";
    echo.mapId = initialMap.id;
    echo.x = TRAINING_POSITION.x;
    echo.y = TRAINING_POSITION.y;
    echo.spawnX = echo.x;
    echo.spawnY = echo.y;
    echo.health = 1;
    echo.maxHealth = 1;
    echo.rank = "treino";
    this.state.monsters.set(echo.speciesId, echo);
    this.monsterRuntime.set(echo.speciesId, { species: null, nextAttackAt: 0, contributions: new Map(), returning: false });

    for (const map of mapsData.mapas) {
      for (const placement of map.pontos_coleta) {
        const catalog = gatheringNodeById(professionsData, placement.id);
        if (!catalog) continue;
        const node = new GatheringNode();
        node.professionId = catalog.profissao_id;
        node.itemId = catalog.item_id;
        node.mapId = map.id;
        node.x = (placement.x + 0.5) * TILE_SIZE;
        node.y = (placement.y + 0.5) * TILE_SIZE;
        this.state.gatheringNodes.set(placement.id, node);
      }
    }

    for (const map of mapsData.mapas) {
      for (const area of map.areas_surgimento) {
        const monsterSpecies = speciesById.get(area.monstro_id);
        if (!monsterSpecies) continue;
        const count = monsterSpecies.rank === "comum" ? 4 : 1;
        for (let index = 0; index < count; index += 1) {
          const points = [
            { x: 0.5, y: 0.5 },
            { x: area.largura - 0.5, y: 0.5 },
            { x: 0.5, y: area.altura - 0.5 },
            { x: area.largura - 0.5, y: area.altura - 0.5 },
          ];
          const point = points[index % points.length];
          const monster = new Monster();
          const id = `${area.id}_${index + 1}`;
          const stats = calculateMonsterStats(monsterSpecies, monstersData);
          monster.speciesId = monsterSpecies.id;
          monster.name = monsterSpecies.nome;
          monster.mapId = map.id;
          monster.x = (area.x + point.x) * TILE_SIZE;
          monster.y = (area.y + point.y) * TILE_SIZE;
          monster.spawnX = monster.x;
          monster.spawnY = monster.y;
          monster.health = stats.maxHealth;
          monster.maxHealth = stats.maxHealth;
          monster.level = monsterSpecies.nivel;
          monster.rank = monsterSpecies.rank;
          this.state.monsters.set(id, monster);
          this.monsterRuntime.set(id, {
            species: monsterSpecies,
            nextAttackAt: 0,
            nextImpactAt: Date.now() + 12000,
            nextSpecialAt: Date.now() + 16000,
            pendingAbility: null,
            contributions: new Map(),
            returning: false,
          });
        }
      }
    }
  }

  async onJoin(client, options) {
    const account = this.getSessionAccount(options?.sessionToken);
    if (!account) throw new Error("Sessão inválida ou expirada.");
    const character = this.db.prepare("SELECT * FROM characters WHERE id = ?").get(options?.characterId);
    if (!character || character.account_id !== account.id) throw new Error("Personagem inválido.");
    if (this.activeAccounts.has(account.id)) throw new Error("Esta conta já está conectada.");

    const map = mapsById.get(character.map_id) ?? initialMap;
    const player = new Player();
    player.name = character.name;
    player.characterId = character.id;
    player.appearance = character.appearance_json;
    player.mapId = map.id;
    player.x = character.x;
    player.y = character.y;
    if (!canOccupy(map, player.x, player.y)) {
      player.x = map.tamanho.largura * TILE_SIZE / 2;
      player.y = map.tamanho.altura * TILE_SIZE / 2;
    }
    player.level = character.level;
    player.experienceTotal = character.experience_total;
    player.pendingAttributePoints = character.pending_attribute_points;
    player.eteritas = character.eteritas ?? 0;
    player.autoAttack = Boolean(character.auto_attack);
    player.autoCollect = Boolean(character.auto_collect);
    player.autoGather = Boolean(character.auto_gather);
    player.health = character.health;
    player.energy = character.energy;
    player.protectionUntil = Date.now() + 3000;
    player.shield = character.shield_value ?? 0;
    player.shieldUntil = character.shield_expires_at ?? 0;

    const now = Date.now();
    for (const profession of professionsData.profissoes) {
      this.db.prepare("INSERT OR IGNORE INTO character_professions(character_id, profession_id) VALUES (?, ?)").run(character.id, profession.id);
    }
    this.db.prepare("INSERT OR IGNORE INTO character_map_attunements(character_id, map_id, attuned_at) VALUES (?, ?, ?)")
      .run(character.id, initialMap.id, now);
    this.db.prepare("INSERT OR IGNORE INTO character_map_attunements(character_id, map_id, attuned_at) VALUES (?, ?, ?)")
      .run(character.id, map.id, now);
    const session = {
      sessionId: client.sessionId,
      accountId: account.id,
      characterId: character.id,
      client,
      attributes: parseJson(character.attributes_json, { forca: 5, agilidade: 5, intelecto: 5, vitalidade: 5 }),
      lastSafeMapId: character.last_safe_map_id,
      lastCommonMapId: character.last_common_map_id,
      lastMoveAt: now,
      lastAttackAt: 0,
      lastActionAt: 0,
      skillCooldowns: new Map(Object.entries(parseJson(character.skill_cooldowns_json, {}))),
      combatUntil: 0,
      manualTargetId: null,
      recentKills: [],
      recentTraining: [],
      recentGathering: [],
      classId: character.class_id || "aventureiro",
      classChangedAt: character.class_changed_at ?? 0,
      consumableUntil: character.consumable_cooldown_until ?? 0,
      selectedProfessionId: character.selected_profession_id || "herborismo",
      selectedNodeId: character.selected_node_id,
      gathering: null,
      gatherRetryAt: 0,
      fastTravel: null,
      fastTravelCooldownUntil: character.travel_cooldown_until ?? 0,
      attunedMaps: new Set(this.db.prepare("SELECT map_id FROM character_map_attunements WHERE character_id = ?").all(character.id).map((row) => row.map_id)),
      activity: map.id === initialMap.id && player.level < 5 ? "training" : "combat",
      activitySince: now,
      nextRegenAt: now + 1000,
      professions: this.db.prepare("SELECT * FROM character_professions WHERE character_id = ?").all(character.id).map((row) => ({
        id: row.profession_id,
        level: row.level,
        experienceTotal: row.experience_total,
        toolTier: row.tool_tier,
      })),
      inventory: this.db.prepare("SELECT * FROM inventory_items WHERE character_id = ? ORDER BY created_at").all(character.id).map(rowToItem),
      bosses: new Set(this.db.prepare("SELECT boss_id FROM boss_defeats WHERE character_id = ?").all(character.id).map((row) => row.boss_id)),
    };
    this.activeAccounts.set(account.id, client.sessionId);
    this.characterSessions.set(client.sessionId, session);
    this.state.players.set(client.sessionId, player);
    this.recalculatePlayer(client.sessionId, false);
    this.updateMissionObjectives(client.sessionId, "visitar", { mapId: player.mapId });

    if (player.health <= 0) {
      player.mapId = session.lastSafeMapId;
      this.recalculatePlayer(client.sessionId, false);
      player.health = player.maxHealth;
      player.energy = player.maxEnergy;
    } else {
      player.health = Math.min(player.health, player.maxHealth);
      player.energy = Math.min(player.energy, player.maxEnergy);
    }

    this.applyOfflineRest(client.sessionId, character);
    this.clock.setTimeout(() => {
      if (!this.characterSessions.has(client.sessionId)) return;
      this.sendInventory(client.sessionId);
      this.sendSkillState(client.sessionId);
      this.sendProfessionState(client.sessionId);
      this.sendTravelState(client.sessionId);
      this.sendSocialStates(client.sessionId);
      this.sendDailyState(client.sessionId);
      this.sendClanState(client.sessionId);
      this.sendMissionState(client.sessionId);
      for (const drop of this.drops.values()) {
        if (drop.ownerCharacterId !== character.id) continue;
        client.send("dropSpawn", { id: drop.id, x: drop.x, y: drop.y, mapId: drop.mapId, item: publicItem(drop.item), expiresAt: drop.expiresAt });
      }
      const restReport = this.db.prepare("SELECT rest_report_json FROM characters WHERE id = ?").get(character.id).rest_report_json;
      if (restReport) client.send("restReport", parseJson(restReport));
    }, 150);
    this.saveCharacter(client.sessionId);
  }

  saveCharacter(sessionId, disconnectedAt = null) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;
    const map = mapsById.get(player.mapId);
    if (map?.tipo === "cidade") session.lastSafeMapId = map.id;
    if (map?.tipo === "zona_combate") session.lastCommonMapId = map.id;
    const activityReference = this.buildActivityReference(sessionId, disconnectedAt ?? Date.now());
    this.db.prepare(`
      UPDATE characters SET level = ?, experience_total = ?, attributes_json = ?,
        pending_attribute_points = ?, health = ?, energy = ?, map_id = ?,
        last_safe_map_id = ?, last_common_map_id = ?, x = ?, y = ?,
        auto_attack = ?, auto_collect = ?, disconnected_at = ?, activity_reference_json = ?,
        skill_cooldowns_json = ?, shield_value = ?, shield_expires_at = ?,
        auto_gather = ?, selected_profession_id = ?, selected_node_id = ?, travel_cooldown_until = ?, eteritas = ?,
        class_id = ?, class_changed_at = ?, consumable_cooldown_until = ?, updated_at = ?
      WHERE id = ?
    `).run(
      player.level,
      player.experienceTotal,
      JSON.stringify(session.attributes),
      player.pendingAttributePoints,
      player.health,
      player.energy,
      player.mapId,
      session.lastSafeMapId,
      session.lastCommonMapId,
      player.x,
      player.y,
      Number(player.autoAttack),
      Number(player.autoCollect),
      disconnectedAt,
      activityReference ? JSON.stringify(activityReference) : null,
      JSON.stringify(Object.fromEntries(session.skillCooldowns)),
      player.shield,
      player.shieldUntil,
      Number(player.autoGather),
      session.selectedProfessionId,
      session.selectedNodeId,
      session.fastTravelCooldownUntil,
      player.eteritas,
      session.classId,
      session.classChangedAt,
      session.consumableUntil,
      Date.now(),
      session.characterId,
    );
  }

  buildActivityReference(sessionId, now) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || (!player.autoAttack && !player.autoGather) || player.dead) return null;
    const cutoff = now - 300000;
    session.recentKills = session.recentKills.filter((timestamp) => timestamp >= cutoff);
    session.recentTraining = session.recentTraining.filter((timestamp) => timestamp >= cutoff);
    session.recentGathering = session.recentGathering.filter((timestamp) => timestamp >= cutoff);
    const profession = session.professions.find((candidate) => candidate.id === session.selectedProfessionId);
    return {
      activity: session.activity,
      nodeId: session.selectedNodeId,
      professionId: session.selectedProfessionId,
      professionLevel: profession?.level ?? 1,
      professionExperienceTotal: profession?.experienceTotal ?? 0,
      toolTier: profession?.toolTier ?? 1,
      mapId: session.activity === "training" ? initialMap.id : session.activity === "gathering" ? player.mapId : session.lastCommonMapId,
      recentKills: session.recentKills,
      recentTraining: session.recentTraining,
      recentGathering: session.recentGathering,
      windowSeconds: Math.min(300, Math.max(0, (now - session.activitySince) / 1000)),
    };
  }

  setActivity(sessionId, activity, now = Date.now()) {
    const session = this.characterSessions.get(sessionId);
    if (!session || session.activity === activity) return;
    session.activity = activity;
    session.activitySince = now;
  }

  recalculatePlayer(sessionId, preserveResources = true) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;
    const oldHealth = player.health;
    const oldEnergy = player.energy;
    for (const item of session.inventory.filter((candidate) => candidate.itemType === "equipment")) item.bonuses = equipmentBonuses(item);
    const stats = calculateDerivedStats(
      player.level,
      session.attributes,
      session.inventory.filter((item) => item.equippedSlot),
    );
    Object.assign(player, stats);
    Object.assign(player, session.attributes);
    if (preserveResources) {
      player.health = Math.min(oldHealth, stats.maxHealth);
      player.energy = Math.min(oldEnergy, stats.maxEnergy);
    }
    const progress = experienceProgress(player.experienceTotal, player.level);
    player.experienceCurrent = progress.current;
    player.experienceNext = progress.next;
  }

  grantExperience(sessionId, amount, { training = false, silent = false } = {}) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || amount <= 0 || player.level >= 100) return { experience: 0, levels: 0 };
    const cap = training ? xpTotalForLevel(5) : xpTotalForLevel(100);
    const granted = Math.max(0, Math.min(Math.floor(amount), cap - player.experienceTotal));
    if (!granted) return { experience: 0, levels: 0 };
    const oldLevel = player.level;
    player.experienceTotal += granted;
    player.level = levelForExperience(player.experienceTotal);
    const levels = player.level - oldLevel;
    player.pendingAttributePoints += levels * 3;
    this.recalculatePlayer(sessionId);
    if (!silent) session.client.send("xp", { amount: granted, levels, level: player.level });
    return { experience: granted, levels };
  }

  handleMove(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead || !data || data.mapId !== player.mapId) return;
    const map = mapsById.get(player.mapId);
    if (!map || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
    const now = Date.now();
    if (now < player.rootedUntil) {
      session.client.send("positionCorrection", { x: player.x, y: player.y, mapId: player.mapId });
      return;
    }
    if (Math.hypot(data.x - player.x, data.y - player.y) > 1) this.cancelFastTravel(sessionId);
    if (session.gathering && Math.hypot(data.x - player.x, data.y - player.y) > 1) this.cancelGathering(sessionId);
    const elapsed = Math.max(0.05, Math.min(1, (now - session.lastMoveAt) / 1000));
    const speedMultiplier = now < player.slowedUntil ? Math.max(0.1, 1 - player.slowPercent / 100) : 1;
    const maximumDistance = PLAYER_SPEED * speedMultiplier * elapsed + 24;
    const distance = Math.hypot(data.x - player.x, data.y - player.y);
    session.lastMoveAt = now;
    if (distance > maximumDistance || !canOccupy(map, data.x, data.y)) {
      session.client.send("positionCorrection", { x: player.x, y: player.y, mapId: player.mapId });
      return;
    }
    player.x = data.x;
    player.y = data.y;
    player.flipX = Boolean(data.flipX);
  }

  handleTravel(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead || !data) return;
    const connection = mapsById.get(player.mapId)?.conexoes.find((candidate) => candidate.destino === data.destination);
    const worldDestination = worldMapsById.get(data.destination);
    if (!connection || !worldDestination) return session.client.send("actionError", { message: "Esta viagem não está disponível." });
    if (!isNearPortal(mapsById.get(player.mapId), connection, player)) return session.client.send("actionError", { message: "Aproxime-se do portal para viajar." });
    if (player.level < worldDestination.nivel_min) return session.client.send("actionError", { message: `Nível ${worldDestination.nivel_min} necessário.` });
    const gate = travelData.portoes_progressao.find((candidate) => candidate.destino_mapa_id === data.destination);
    if (gate && !session.bosses.has(gate.chefe_id)) return session.client.send("actionError", { message: "Derrote o chefe exigido antes de atravessar." });
    this.changePlayerMap(sessionId, data.destination, {
      x: (connection.ponto_chegada.x + 0.5) * TILE_SIZE,
      y: (connection.ponto_chegada.y + 0.5) * TILE_SIZE,
    });
  }

  sendTravelState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    session.client.send("travelState", {
      attunedMaps: [...session.attunedMaps],
      channel: session.fastTravel,
      cooldownUntil: session.fastTravelCooldownUntil,
    });
  }

  cancelFastTravel(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session?.fastTravel) return;
    session.fastTravel = null;
    this.sendTravelState(sessionId);
  }

  startFastTravel(sessionId, destination) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const worldDestination = worldMapsById.get(destination);
    if (!session || !player || !worldDestination || player.dead) return;
    const fail = (message) => session.client.send("actionError", { message });
    if (player.level < 5) return fail("Viagem rápida desbloqueada no nível 5.");
    if (!session.attunedMaps.has(player.mapId) || !session.attunedMaps.has(destination)) return fail("Sintonize origem e destino antes de viajar.");
    if (Date.now() < session.fastTravelCooldownUntil) return fail("Viagem rápida em recarga.");
    if (Date.now() < session.combatUntil) return fail("Viaje somente fora de combate.");
    if (player.level < worldDestination.nivel_min) return fail(`Nível ${worldDestination.nivel_min} necessário.`);
    const gate = travelData.portoes_progressao.find((candidate) => candidate.destino_mapa_id === destination);
    if (gate && !session.bosses.has(gate.chefe_id)) return fail("Derrote o chefe exigido antes de atravessar.");
    let bossActive = false;
    this.state.monsters.forEach((monster) => {
      if (monster.mapId === destination && monster.rank === "chefe" && monster.alive && monster.targetId) bossActive = true;
    });
    if (bossActive) return fail("O destino possui um encontro de chefe ativo.");
    session.fastTravel = { destination, completeAt: Date.now() + 5000 };
    this.sendTravelState(sessionId);
  }

  completeFastTravel(sessionId, now) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const channel = session?.fastTravel;
    if (!channel || now < channel.completeAt) return;
    const destination = worldMapsById.get(channel.destination);
    const gate = travelData.portoes_progressao.find((candidate) => candidate.destino_mapa_id === channel.destination);
    if (!destination || player.dead || now < session.combatUntil || player.level < destination.nivel_min
      || !session.attunedMaps.has(channel.destination) || (gate && !session.bosses.has(gate.chefe_id))) {
      this.cancelFastTravel(sessionId);
      return;
    }
    session.fastTravelCooldownUntil = now + 10000;
    session.fastTravel = null;
    const map = mapsById.get(channel.destination);
    this.changePlayerMap(sessionId, channel.destination, map.ressonador
      ? { x: (map.ressonador.x + 0.5) * TILE_SIZE, y: (map.ressonador.y + 0.5) * TILE_SIZE }
      : null);
  }

  changePlayerMap(sessionId, mapId, spawn = null) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const map = mapsById.get(mapId);
    if (!session || !player || !map) return;
    player.mapId = mapId;
    session.attunedMaps.add(mapId);
    this.db.prepare("INSERT OR IGNORE INTO character_map_attunements(character_id, map_id, attuned_at) VALUES (?, ?, ?)")
      .run(session.characterId, mapId, Date.now());
    player.x = spawn?.x ?? map.tamanho.largura * TILE_SIZE / 2;
    player.y = spawn?.y ?? map.tamanho.altura * TILE_SIZE / 2;
    player.targetId = "";
    player.protectionUntil = Date.now() + 3000;
    session.manualTargetId = null;
    session.combatUntil = 0;
    session.gathering = null;
    session.fastTravel = null;
    session.lastMoveAt = Date.now();
    if (map.tipo === "cidade") session.lastSafeMapId = mapId;
    if (map.tipo === "zona_combate") session.lastCommonMapId = mapId;
    this.setActivity(sessionId, mapId === initialMap.id && player.level < 5 ? "training" : "combat");
    this.updateMissionObjectives(sessionId, "visitar", { mapId });
    session.client.send("mapChange", { mapId, x: player.x, y: player.y });
    this.sendTravelState(sessionId);
    this.saveCharacter(sessionId);
  }

  canFightMonster(sessionId, monster) {
    const player = this.state.players.get(sessionId);
    const session = this.characterSessions.get(sessionId);
    if (!player || !session || player.dead || !monster.alive) return false;
    if (monster.speciesId === "eco_de_treino") return player.mapId === initialMap.id && player.level < 5;
    const monsterSpecies = speciesById.get(monster.speciesId);
    if (monsterSpecies?.rank !== "chefe") return true;
    const access = travelData.acesso_chefes.find((candidate) => candidate.chefe_id === monsterSpecies.id);
    return player.level >= access.nivel_minimo && (!access.chefe_exigido || session.bosses.has(access.chefe_exigido));
  }

  handleTarget(sessionId, data) {
    const player = this.state.players.get(sessionId);
    const session = this.characterSessions.get(sessionId);
    const monster = this.state.monsters.get(data?.targetId);
    if (!player || !session || !monster || monster.mapId !== player.mapId || !this.canFightMonster(sessionId, monster)) return;
    this.cancelGathering(sessionId);
    if (distanceInTiles(player, monster) > 6) return session.client.send("actionError", { message: "Alvo fora do raio de seleção." });
    session.manualTargetId = data.targetId;
    player.targetId = data.targetId;
  }

  nearestTarget(sessionId) {
    const player = this.state.players.get(sessionId);
    const session = this.characterSessions.get(sessionId);
    if (!player || !session) return null;
    const manual = session.manualTargetId ? this.state.monsters.get(session.manualTargetId) : null;
    if (manual && manual.mapId === player.mapId && distanceInTiles(player, manual) <= 6 && this.canFightMonster(sessionId, manual)) return { id: session.manualTargetId, monster: manual };
    let nearest = null;
    this.state.monsters.forEach((monster, id) => {
      if (monster.mapId !== player.mapId || !this.canFightMonster(sessionId, monster)) return;
      const distance = distanceInTiles(player, monster);
      if (distance > 6 || (nearest && distance >= nearest.distance)) return;
      nearest = { id, monster, distance };
    });
    return nearest;
  }

  tryPlayerAttack(sessionId, requestedTargetId = null, automatic = false) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead) return false;
    const now = Date.now();
    if (now - session.lastActionAt < 100 || now - session.lastAttackAt < BASIC_ATTACK_INTERVAL_MS) return false;
    const targetId = requestedTargetId ?? player.targetId ?? this.nearestTarget(sessionId)?.id;
    const monster = targetId ? this.state.monsters.get(targetId) : null;
    if (!monster || monster.mapId !== player.mapId || !this.canFightMonster(sessionId, monster)) return false;
    if (distanceInTiles(player, monster) > 1.05 || !hasLineOfSight(mapsById.get(player.mapId), player, monster)) {
      if (!automatic) session.client.send("actionError", { message: "Aproxime-se do alvo para atacar." });
      return false;
    }

    session.lastAttackAt = now;
    session.lastActionAt = now;
    this.cancelFastTravel(sessionId);
    player.protectionUntil = 0;
    if (monster.speciesId === "eco_de_treino") {
      this.setActivity(sessionId, "training", now);
      session.recentTraining.push(now);
      this.grantExperience(sessionId, personagemData.treino_inicial.experiencia_por_golpe, { training: true });
      this.broadcast("combat", { mapId: player.mapId, sourceId: sessionId, targetId, training: true, hit: true, damage: 0 });
      if (player.level >= 5) {
        player.autoAttack = false;
        player.targetId = "";
        session.manualTargetId = null;
      }
      this.saveCharacter(sessionId);
      return true;
    }

    session.combatUntil = now + 5000;
    player.inCombat = true;
    const runtime = this.monsterRuntime.get(targetId);
    const monsterSpecies = runtime.species;
    const stats = calculateMonsterStats(monsterSpecies, monstersData);
    if (!monster.targetId || monsterSpecies.agressao === "defensiva") monster.targetId = sessionId;
    const result = resolveDamage({
      attack: player.attackPhysical,
      criticalChance: player.critical,
      targetDefense: stats.defense,
      targetDodge: stats.dodge,
    });
    let effective = 0;
    if (result.hit) {
      effective = Math.min(monster.health, result.damage);
      monster.health -= effective;
      const contribution = runtime.contributions.get(sessionId) ?? { damage: 0, firstAt: now };
      contribution.damage += effective;
      runtime.contributions.set(sessionId, contribution);
    }
    this.broadcast("combat", {
      mapId: player.mapId,
      sourceId: sessionId,
      targetId,
      hit: result.hit,
      critical: result.critical,
      damage: effective,
    });
    if (monster.health <= 0) this.killMonster(targetId, now);
    return true;
  }

  clanMembership(characterId) {
    return this.db.prepare("SELECT * FROM clan_members WHERE character_id = ?").get(characterId) ?? null;
  }

  clanAudit(clanId, actorId, action) {
    this.db.prepare("INSERT INTO clan_audit(id, clan_id, actor_character_id, action, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(randomUUID(), clanId, actorId, action, Date.now());
    this.db.prepare("DELETE FROM clan_audit WHERE clan_id = ? AND id NOT IN (SELECT id FROM clan_audit WHERE clan_id = ? ORDER BY created_at DESC LIMIT 50)").run(clanId, clanId);
  }

  sendClanState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const membership = this.clanMembership(session.characterId);
    const clan = membership ? this.db.prepare("SELECT * FROM clans WHERE id = ?").get(membership.clan_id) : null;
    session.client.send("clanState", {
      clan: clan ? { ...clan, role: membership.role, members: this.db.prepare("SELECT * FROM clan_members WHERE clan_id = ?").all(clan.id).map((member) => ({
        ...member,
        name: this.db.prepare("SELECT name FROM characters WHERE id = ?").get(member.character_id)?.name,
      })) } : null,
      invites: this.db.prepare("SELECT * FROM clan_invites WHERE invitee_character_id = ? AND expires_at > ?").all(session.characterId, Date.now()).map((invite) => ({
        id: invite.id,
        clanName: this.db.prepare("SELECT name FROM clans WHERE id = ?").get(invite.clan_id)?.name,
        expiresAt: invite.expires_at,
      })),
    });
  }

  clanCreate(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const name = String(data?.name ?? "").trim();
    const tag = String(data?.tag ?? "").trim().toUpperCase();
    const description = String(data?.description ?? "").trim().slice(0, 140);
    if (!session || !player || player.level < 20 || mapsById.get(player.mapId)?.tipo !== "cidade" || this.clanMembership(session.characterId)) return;
    if (name.length < 3 || name.length > 24 || !/^[A-Z0-9]{2,5}$/.test(tag) || player.eteritas < 1000) return;
    if (this.db.prepare("SELECT id FROM clans WHERE name = ? OR tag = ?").get(name, tag)) return;
    const clanId = randomUUID();
    this.addEteritas(sessionId, -1000);
    this.db.prepare("INSERT INTO clans(id, name, tag, description, leader_character_id, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(clanId, name, tag, description, session.characterId, Date.now());
    this.db.prepare("INSERT INTO clan_members(clan_id, character_id, role) VALUES (?, ?, 'lider')").run(clanId, session.characterId);
    this.clanAudit(clanId, session.characterId, "criacao");
    this.sendClanState(sessionId);
    this.saveCharacter(sessionId);
  }

  clanInvite(sessionId, characterName) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    const target = this.db.prepare("SELECT * FROM characters WHERE name = ?").get(String(characterName ?? "").trim());
    if (!session || !membership || !["lider", "oficial"].includes(membership.role) || !target || this.clanMembership(target.id)) return;
    if (this.db.prepare("SELECT COUNT(*) AS total FROM clan_members WHERE clan_id = ?").get(membership.clan_id).total >= 50) return;
    this.db.prepare("INSERT INTO clan_invites(id, clan_id, inviter_character_id, invitee_character_id, expires_at) VALUES (?, ?, ?, ?, ?)")
      .run(randomUUID(), membership.clan_id, session.characterId, target.id, Date.now() + 60000);
    for (const [otherId, other] of this.characterSessions) {
      if (other.characterId === target.id || other.characterId === session.characterId) this.sendClanState(otherId);
    }
  }

  clanAccept(sessionId, inviteId) {
    const session = this.characterSessions.get(sessionId);
    const invite = this.db.prepare("SELECT * FROM clan_invites WHERE id = ? AND invitee_character_id = ? AND expires_at > ?").get(inviteId, session?.characterId, Date.now());
    if (!session || !invite || this.clanMembership(session.characterId)) return;
    this.db.prepare("INSERT INTO clan_members(clan_id, character_id, role) VALUES (?, ?, 'membro')").run(invite.clan_id, session.characterId);
    this.db.prepare("DELETE FROM clan_invites WHERE id = ?").run(inviteId);
    this.clanAudit(invite.clan_id, session.characterId, "entrada");
    for (const otherId of this.characterSessions.keys()) this.sendClanState(otherId);
  }

  clanLeave(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    if (!membership || membership.role === "lider") return;
    this.db.prepare("DELETE FROM clan_members WHERE character_id = ?").run(session.characterId);
    this.clanAudit(membership.clan_id, session.characterId, "saida");
    for (const otherId of this.characterSessions.keys()) this.sendClanState(otherId);
  }

  clanRemove(sessionId, characterId) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    const target = this.db.prepare("SELECT * FROM clan_members WHERE clan_id = ? AND character_id = ?").get(membership?.clan_id, characterId);
    if (!membership || !target || target.role === "lider" || (membership.role === "oficial" && target.role !== "membro") || membership.role === "membro") return;
    this.db.prepare("DELETE FROM clan_members WHERE character_id = ?").run(characterId);
    this.clanAudit(membership.clan_id, session.characterId, `remocao:${characterId}`);
    for (const otherId of this.characterSessions.keys()) this.sendClanState(otherId);
  }

  clanRole(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    const role = data?.role;
    if (!membership || membership.role !== "lider" || !["oficial", "membro"].includes(role)) return;
    this.db.prepare("UPDATE clan_members SET role = ? WHERE clan_id = ? AND character_id = ? AND role != 'lider'").run(role, membership.clan_id, data?.characterId);
    this.clanAudit(membership.clan_id, session.characterId, `cargo:${data?.characterId}:${role}`);
    for (const otherId of this.characterSessions.keys()) this.sendClanState(otherId);
  }

  clanDescription(sessionId, description) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    if (!membership || membership.role !== "lider") return;
    this.db.prepare("UPDATE clans SET description = ? WHERE id = ?").run(String(description ?? "").slice(0, 140), membership.clan_id);
    this.clanAudit(membership.clan_id, session.characterId, "descricao");
    this.sendClanState(sessionId);
  }

  clanTransfer(sessionId, characterId) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    const target = this.db.prepare("SELECT * FROM clan_members WHERE clan_id = ? AND character_id = ?").get(membership?.clan_id, characterId);
    if (!membership || membership.role !== "lider" || !target) return;
    this.db.prepare("UPDATE clan_members SET role = 'oficial' WHERE character_id = ?").run(session.characterId);
    this.db.prepare("UPDATE clan_members SET role = 'lider' WHERE character_id = ?").run(characterId);
    this.db.prepare("UPDATE clans SET leader_character_id = ? WHERE id = ?").run(characterId, membership.clan_id);
    this.clanAudit(membership.clan_id, session.characterId, `lideranca:${characterId}`);
    for (const otherId of this.characterSessions.keys()) this.sendClanState(otherId);
  }

  clanDissolve(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const membership = session ? this.clanMembership(session.characterId) : null;
    if (!membership || membership.role !== "lider") return;
    this.db.prepare("DELETE FROM clans WHERE id = ?").run(membership.clan_id);
    for (const otherId of this.characterSessions.keys()) this.sendClanState(otherId);
  }

  npcPlacement(npcId) {
    const npc = npcsData.npcs.find((candidate) => candidate.id === npcId);
    const placement = mapsById.get(npc?.mapa_id)?.npcs.find((candidate) => candidate.id === npcId);
    return npc && placement ? { npc, placement } : null;
  }

  npcInteract(sessionId, npcId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const found = this.npcPlacement(npcId);
    if (!session || !player || !found || player.mapId !== found.npc.mapa_id) return;
    const position = { x: (found.placement.x + 0.5) * TILE_SIZE, y: (found.placement.y + 0.5) * TILE_SIZE };
    if (distanceInTiles(player, position) > 2) return session.client.send("actionError", { message: "Aproxime-se do NPC." });
    this.updateMissionObjectives(sessionId, "falar", { npcId });
    if (found.npc.funcao === "cura" && Date.now() >= session.combatUntil) {
      player.health = player.maxHealth;
      player.energy = player.maxEnergy;
      this.saveCharacter(sessionId);
    }
    this.sendNpcState(sessionId, found);
  }

  sendNpcState(sessionId, found, serviceMessage = null) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const salePrices = found.npc.loja.length ? Object.fromEntries(session.inventory
      .filter((item) => !item.equippedSlot)
      .map((item) => [item.instanceId, npcPurchasePrice(item, inventoryData, monstersData)])
      .filter(([, price]) => price > 0)) : {};
    session.client.send("npcState", {
      npc: found.npc,
      serviceMessage: serviceMessage ?? (found.npc.funcao === "reparo" ? "Equipamentos não possuem durabilidade; nenhum reparo é necessário." : found.npc.funcao === "cura" ? "Vida e energia restauradas." : ""),
      salePrices,
    });
  }

  createBaseEquipment(itemId) {
    const index = inventoryData.itens_base.findIndex((item) => item.item_id === itemId);
    if (index < 0) return null;
    let calls = 0;
    return generateEquipment(1, inventoryData, () => calls++ === 0 ? index / inventoryData.itens_base.length : 0);
  }

  shopBuy(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const found = this.npcPlacement(data?.npcId);
    if (!session || !player || !found || player.mapId !== found.npc.mapa_id) return;
    const position = { x: (found.placement.x + 0.5) * TILE_SIZE, y: (found.placement.y + 0.5) * TILE_SIZE };
    if (distanceInTiles(player, position) > 2) return;
    const offer = found.npc.loja.find((item) => item.item_id === data?.itemId);
    const quantity = data?.quantity ?? 1;
    if (!offer || !Number.isInteger(quantity) || quantity <= 0 || quantity > 99) return;
    const cost = offer.preco_eteritas * quantity;
    if (player.eteritas < cost) return session.client.send("actionError", { message: "Eteritas insuficientes." });
    const freeSlots = INVENTORY_CAPACITY - this.inventoryUsed(session);
    if (offer.nivel_item && quantity > freeSlots) return session.client.send("actionError", { message: "Inventário cheio." });
    if (!offer.nivel_item) {
      const stackSpace = session.inventory
        .filter((item) => !item.equippedSlot && item.itemType !== "equipment" && item.itemId === offer.item_id)
        .reduce((total, item) => total + 99 - item.quantity, 0);
      if (quantity > stackSpace + freeSlots * 99) return session.client.send("actionError", { message: "Inventário cheio." });
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.addEteritas(sessionId, -cost);
      if (offer.nivel_item) {
        for (let index = 0; index < quantity; index += 1) this.addEquipment(session, this.createBaseEquipment(offer.item_id));
      } else {
        const consumable = npcsData.catalogo_consumiveis.find((item) => item.item_id === offer.item_id);
        this.addMaterial(session, {
          itemId: offer.item_id,
          itemType: "consumable",
          name: consumable.nome,
          effect: consumable.efeito,
          quantity,
          itemLevel: 0,
          rarity: "comum",
          slot: null,
          bonuses: {},
          equippedSlot: null,
        });
      }
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.saveCharacter(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  shopSell(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const found = this.npcPlacement(data?.npcId);
    if (!session || !player || !found || !found.npc.loja.length || player.mapId !== found.npc.mapa_id) return;
    const position = { x: (found.placement.x + 0.5) * TILE_SIZE, y: (found.placement.y + 0.5) * TILE_SIZE };
    if (distanceInTiles(player, position) > 2) return session.client.send("actionError", { message: "Aproxime-se do NPC." });
    const item = session.inventory.find((candidate) => candidate.instanceId === data?.instanceId && !candidate.equippedSlot);
    const quantity = data?.quantity ?? 1;
    if (!item || !Number.isInteger(quantity) || quantity <= 0 || quantity > item.quantity || (item.itemType === "equipment" && quantity !== 1)) return;
    const unitPrice = npcPurchasePrice(item, inventoryData, monstersData);
    const total = unitPrice * quantity;
    if (!unitPrice) return session.client.send("actionError", { message: "Este item não pode ser vendido." });
    if (player.eteritas + total > MAX_ETERITAS) return session.client.send("actionError", { message: "Limite de Eteritas atingido." });
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.removeInventoryQuantity(session, item, quantity);
      this.addEteritas(sessionId, total);
      this.saveCharacter(sessionId);
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.sendNpcState(sessionId, found, `Venda concluída: ${total} Eteritas.`);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  useConsumable(sessionId, instanceId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const item = session?.inventory.find((candidate) => candidate.instanceId === instanceId && candidate.itemType === "consumable");
    const consumable = item ? npcsData.catalogo_consumiveis.find((candidate) => candidate.item_id === item.itemId) : null;
    if (!session || !player || !item || !consumable || player.dead || Date.now() < session.consumableUntil) return;
    if (item.itemId === "antidoto") session.client.send("actionError", { message: "Veneno removido." });
    else if (item.itemId.startsWith("pocao_vida_")) {
      const amounts = { pocao_vida_pequena: 150, pocao_vida_media: 500, pocao_vida_grande: 1200 };
      player.health = Math.min(player.maxHealth, player.health + amounts[item.itemId]);
    } else if (item.itemId.startsWith("pocao_energia_")) {
      const amounts = { pocao_energia_pequena: 60, pocao_energia_media: 150, pocao_energia_grande: 300 };
      player.energy = Math.min(player.maxEnergy, player.energy + amounts[item.itemId]);
    }
    session.consumableUntil = Date.now() + 10000;
    this.removeInventoryQuantity(session, item, 1);
    this.sendInventory(sessionId);
    this.saveCharacter(sessionId);
  }

  missionKey(mission) {
    return mission.repeticao === "diaria" ? new Date().toISOString().slice(0, 10) : "unica";
  }

  missionRecord(characterId, mission) {
    return this.db.prepare("SELECT * FROM character_missions WHERE character_id = ? AND mission_id = ? AND daily_key = ?")
      .get(characterId, mission.id, this.missionKey(mission));
  }

  missionAvailable(characterId, mission, playerLevel) {
    if (playerLevel < mission.nivel_minimo || this.missionRecord(characterId, mission)) return false;
    if (!mission.pre_requisito) return true;
    const previous = missionsById.get(mission.pre_requisito);
    const record = previous ? this.missionRecord(characterId, previous) : null;
    return record?.status === "completed";
  }

  acceptMission(sessionId, missionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const mission = missionsById.get(missionId);
    if (!session || !player || !mission || !this.missionAvailable(session.characterId, mission, player.level)) return;
    const progress = mission.objetivos.map((objective) => ({ ...objective, current: 0 }));
    this.db.prepare("INSERT INTO character_missions(character_id, mission_id, daily_key, status, progress_json, updated_at) VALUES (?, ?, ?, 'active', ?, ?)")
      .run(session.characterId, missionId, this.missionKey(mission), JSON.stringify(progress), Date.now());
    this.sendMissionState(sessionId);
  }

  sendMissionState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;
    session.client.send("missionState", {
      missions: allMissions.map((mission) => {
        const record = this.missionRecord(session.characterId, mission);
        return {
          id: mission.id,
          name: mission.nome,
          text: mission.texto,
          level: mission.nivel_minimo,
          available: this.missionAvailable(session.characterId, mission, player.level),
          status: record?.status ?? "unaccepted",
          objectives: record ? parseJson(record.progress_json, []) : mission.objetivos,
          rewards: mission.recompensas,
        };
      }),
    });
  }

  updateMissionObjectives(sessionId, type, values) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const records = this.db.prepare("SELECT * FROM character_missions WHERE character_id = ? AND status = 'active'").all(session.characterId);
    for (const record of records) {
      const mission = missionsById.get(record.mission_id);
      const progress = parseJson(record.progress_json, []);
      let changed = false;
      for (const objective of progress) {
        const targetMatches = objective.tipo === type && (
          (type === "matar" && objective.monstro_id === values.monstroId)
          || (type === "derrotar_chefe" && objective.monstro_id === values.monstroId)
          || (type === "coletar" && objective.item_id === values.itemId)
          || (type === "falar" && objective.npc_id === values.npcId)
          || (type === "visitar" && objective.mapa_id === values.mapId)
        );
        if (!targetMatches || objective.current >= objective.quantidade) continue;
        objective.current = Math.min(objective.quantidade, objective.current + (values.quantity ?? 1));
        changed = true;
      }
      if (!changed) continue;
      const complete = progress.every((objective) => objective.current >= objective.quantidade);
      this.db.prepare("UPDATE character_missions SET status = ?, progress_json = ?, updated_at = ? WHERE character_id = ? AND mission_id = ? AND daily_key = ?")
        .run(complete ? "completed" : "active", JSON.stringify(progress), Date.now(), session.characterId, record.mission_id, record.daily_key);
      if (complete) this.completeMission(sessionId, mission);
    }
    this.sendMissionState(sessionId);
  }

  completeMission(sessionId, mission) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    this.grantExperience(sessionId, mission.recompensas.xp);
    this.addEteritas(sessionId, mission.recompensas.eteritas);
    for (const reward of mission.recompensas.itens ?? []) {
      const consumable = npcsData.catalogo_consumiveis.find((item) => item.item_id === reward.item_id);
      this.addMaterial(session, {
        itemId: reward.item_id,
        itemType: consumable ? "consumable" : "material",
        name: consumable?.nome ?? this.resourceName(reward.item_id),
        effect: consumable?.efeito,
        quantity: reward.quantidade,
        itemLevel: 0,
        rarity: "comum",
        slot: null,
        bonuses: {},
        equippedSlot: null,
      });
    }
    this.sendInventory(sessionId);
    this.saveCharacter(sessionId);
  }

  chooseClass(sessionId, classId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const classData = clansData.classes.catalogo.find((candidate) => candidate.id === classId);
    if (!session || !player || !classData || session.classId === classId || player.level < 30) return;
    if (mapsById.get(player.mapId)?.tipo !== "cidade" || Date.now() < session.combatUntil || this.groupMembership(session.characterId)) return;
    if (Date.now() - session.classChangedAt < 168 * 3600000) return session.client.send("actionError", { message: "Troca de classe em recarga." });
    const firstChoice = session.classId === "aventureiro" && session.classChangedAt === 0;
    if (!firstChoice && player.eteritas < 5000) return session.client.send("actionError", { message: "Eteritas insuficientes." });
    let bossEncounter = false;
    this.state.monsters.forEach((monster) => {
      if (monster.rank === "chefe" && monster.alive && monster.targetId === sessionId) bossEncounter = true;
    });
    if (bossEncounter) return session.client.send("actionError", { message: "Saia do encontro de chefe antes de trocar de classe." });
    if (!firstChoice) this.addEteritas(sessionId, -5000);
    for (const [skillId] of session.skillCooldowns) {
      if (skillsById.get(skillId)?.classe_id) session.skillCooldowns.delete(skillId);
    }
    session.classId = classId;
    session.classChangedAt = Date.now();
    session.recentKills = [];
    session.activitySince = Date.now();
    this.sendSkillState(sessionId);
    this.saveCharacter(sessionId);
  }

  availableSkills(session) {
    return [
      ...adventureSkills,
      ...clansData.skills.filter((skill) => skill.classe_id === session.classId).map((skill) => ({
        ...skill,
        tempo_recarga_segundos: skill.recarga_segundos,
      })),
    ];
  }

  sendSkillState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;
    session.client.send("skillState", {
      classId: session.classId,
      classChangedAt: session.classChangedAt,
      availableSkills: this.availableSkills(session).map((skill) => skill.id),
      cooldowns: Object.fromEntries(session.skillCooldowns),
      shield: player.shield,
      shieldUntil: player.shieldUntil,
    });
  }

  skillTargets(sessionId, skill, requestedTargetId = null) {
    const player = this.state.players.get(sessionId);
    if (!player) return [];
    const targets = [];
    if (skill.tipo_alvo === "inimigo_unico") {
      const targetId = requestedTargetId ?? player.targetId;
      const monster = targetId ? this.state.monsters.get(targetId) : null;
      if (!monster || monster.mapId !== player.mapId || !this.canFightMonster(sessionId, monster)) return [];
      if (distanceInTiles(player, monster) > skill.alcance_tiles) return [];
      if ((skill.requer_linha_de_visao || skill.id === "investida_do_veu") && !hasLineOfSight(mapsById.get(player.mapId), player, monster)) return [];
      return [{ id: targetId, monster, distance: distanceInTiles(player, monster) }];
    }
    let areaOrigin = player;
    if (skill.tipo_alvo === "area_em_ponto") {
      const targetId = requestedTargetId ?? player.targetId;
      const target = targetId ? this.state.monsters.get(targetId) : null;
      if (!target || target.mapId !== player.mapId || !this.canFightMonster(sessionId, target)) return [];
      if (distanceInTiles(player, target) > skill.alcance_tiles || (skill.requer_linha_de_visao && !hasLineOfSight(mapsById.get(player.mapId), player, target))) return [];
      areaOrigin = target;
    }
    this.state.monsters.forEach((monster, id) => {
      if (monster.mapId !== player.mapId || !this.canFightMonster(sessionId, monster)) return;
      const distance = skill.tipo_alvo === "area_em_ponto" ? distanceInTiles(areaOrigin, monster) : distanceInTiles(player, monster);
      if (distance > skill.raio_tiles) return;
      if (skill.requer_linha_de_visao && !hasLineOfSight(mapsById.get(player.mapId), areaOrigin, monster)) return;
      targets.push({ id, monster, distance });
    });
    return targets
      .sort((first, second) => first.distance - second.distance || first.id.localeCompare(second.id))
      .slice(0, skill.maximo_alvos);
  }

  findDashDestination(sessionId, monster, maximumTiles = 4) {
    const player = this.state.players.get(sessionId);
    const map = mapsById.get(player.mapId);
    const candidates = [];
    for (const [offsetX, offsetY] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const point = { x: monster.x + offsetX * TILE_SIZE, y: monster.y + offsetY * TILE_SIZE };
      const distance = Math.hypot(point.x - player.x, point.y - player.y);
      if (distance > maximumTiles * TILE_SIZE + 1 || !canOccupy(map, point.x, point.y)) continue;
      if (!hasLineOfSight(map, player, point) || !hasLineOfSight(map, point, monster)) continue;
      candidates.push({ ...point, distance });
    }
    return candidates.sort((first, second) => first.distance - second.distance)[0] ?? null;
  }

  trySkill(sessionId, skillId, { automatic = false, targetId = null } = {}) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const skill = skillsById.get(skillId);
    if (!session || !player || player.dead || !skill) return false;
    if (["investida_do_veu", "salto_da_bruma"].includes(skill.id) && Date.now() < player.rootedUntil) return false;
    const fail = (message) => {
      if (!automatic) session.client.send("actionError", { message });
      return false;
    };
    const now = Date.now();
    if (now - session.lastActionAt < 100) return false;
    if (skill.classe_id && session.classId !== skill.classe_id) return fail("Classe incompatível.");
    if (player.level < skill.nivel_minimo) return fail(`Desbloqueada no nível ${skill.nivel_minimo}.`);
    if ((session.skillCooldowns.get(skillId) ?? 0) > now) return fail("Skill em recarga.");
    if (player.energy < skill.custo_energia) return fail("Energia insuficiente.");
    const targets = skill.id === "barreira_do_bastiao" ? [] : this.skillTargets(sessionId, skill, targetId);
    if (!targets.length && skill.id !== "barreira_do_bastiao") return fail(skill.tipo_alvo === "inimigo_unico" ? "Selecione um alvo válido ao alcance." : "Nenhum inimigo válido na área.");
    let dashDestination = null;
    if (["investida_do_veu", "salto_da_bruma"].includes(skill.id) && distanceInTiles(player, targets[0].monster) > 1.05) {
      dashDestination = this.findDashDestination(sessionId, targets[0].monster, skill.id === "salto_da_bruma" ? 5 : 4);
      if (!dashDestination) return fail("Não há caminho livre para a investida.");
    }

    player.energy -= skill.custo_energia;
    this.cancelFastTravel(sessionId);
    session.skillCooldowns.set(skillId, now + (skill.tempo_recarga_segundos ?? skill.recarga_segundos) * 1000);
    session.lastActionAt = now;
    player.protectionUntil = 0;
    if (targets.some((target) => target.monster.speciesId !== "eco_de_treino")) {
      session.combatUntil = now + 5000;
      player.inCombat = true;
    }
    if (dashDestination) {
      player.x = dashDestination.x;
      player.y = dashDestination.y;
      session.lastMoveAt = now;
      session.client.send("positionCorrection", { x: player.x, y: player.y, mapId: player.mapId, dash: true });
    }

    let totalEffective = 0;
    for (const target of targets) totalEffective += this.applySkillToMonster(sessionId, skill, target.id, target.monster, now);
    if (["pulso_de_guarda", "barreira_do_bastiao"].includes(skill.id)) {
      player.shield = skillShield(skill, player);
      const duration = skill.escudo?.duracao_segundos ?? skill.duracao_segundos;
      player.shieldUntil = now + duration * 1000;
    }
    const healing = skillHealing(skill, player, totalEffective);
    if (healing > 0) {
      player.health += healing;
      session.client.send("heal", { amount: healing });
    }
    this.sendSkillState(sessionId);
    this.saveCharacter(sessionId);
    return true;
  }

  applySkillToMonster(sessionId, skill, targetId, monster, now) {
    const player = this.state.players.get(sessionId);
    if (monster.speciesId === "eco_de_treino") {
      this.broadcast("combat", { mapId: player.mapId, sourceId: sessionId, targetId, skillId: skill.id, hit: true, damage: 0 });
      return 0;
    }
    const runtime = this.monsterRuntime.get(targetId);
    const stats = calculateMonsterStats(runtime.species, monstersData);
    if (!monster.targetId || runtime.species.agressao === "defensiva") monster.targetId = sessionId;
    const result = resolveDamage({
      attack: skillDamage(skill, player),
      criticalChance: player.critical,
      targetDefense: stats.defense,
      targetDodge: stats.dodge,
    });
    let effective = 0;
    if (result.hit) {
      effective = Math.min(monster.health, result.damage);
      monster.health -= effective;
      const contribution = runtime.contributions.get(sessionId) ?? { damage: 0, firstAt: now };
      contribution.damage += effective;
      runtime.contributions.set(sessionId, contribution);
    }
    this.broadcast("combat", {
      mapId: player.mapId,
      sourceId: sessionId,
      targetId,
      skillId: skill.id,
      hit: result.hit,
      critical: result.critical,
      damage: effective,
    });
    if (monster.health <= 0) this.killMonster(targetId, now);
    return effective;
  }

  tryAutomaticAction(sessionId, targetId) {
    const orderedSkills = this.availableSkills(this.characterSessions.get(sessionId)).sort((first, second) => second.nivel_minimo - first.nivel_minimo);
    for (const skill of orderedSkills) {
      if (this.trySkill(sessionId, skill.id, { automatic: true, targetId })) return true;
    }
    return this.tryPlayerAttack(sessionId, targetId, true);
  }

  addEteritas(sessionId, amount) {
    const player = this.state.players.get(sessionId);
    if (!player || !Number.isFinite(amount)) return 0;
    const previous = player.eteritas;
    player.eteritas = Math.max(0, Math.min(MAX_ETERITAS, player.eteritas + Math.floor(amount)));
    return player.eteritas - previous;
  }

  groupMembership(characterId) {
    return this.db.prepare("SELECT group_id FROM group_members WHERE character_id = ?").get(characterId)?.group_id ?? null;
  }

  groupRewardRecipients(winnerId, monster, runtime) {
    const winnerSession = this.characterSessions.get(winnerId);
    const groupId = this.groupMembership(winnerSession.characterId);
    if (!groupId) return [winnerId];
    const members = new Set(this.db.prepare("SELECT character_id FROM group_members WHERE group_id = ?").all(groupId).map((row) => row.character_id));
    const recipients = [];
    for (const [sessionId, contribution] of runtime.contributions) {
      const session = this.characterSessions.get(sessionId);
      const player = this.state.players.get(sessionId);
      if (!session || !members.has(session.characterId) || !player || player.dead || player.mapId !== monster.mapId) continue;
      if (contribution.damage < 1 || distanceInTiles(player, monster) > 12) continue;
      recipients.push(sessionId);
    }
    return recipients.length ? recipients : [winnerId];
  }

  killMonster(monsterId, now) {
    const monster = this.state.monsters.get(monsterId);
    const runtime = this.monsterRuntime.get(monsterId);
    if (!monster?.alive || !runtime?.species) return;
    monster.alive = false;
    monster.health = 0;
    monster.targetId = "";
    monster.abilityId = "";
    monster.abilityUntil = 0;
    runtime.pendingAbility = null;
    monster.respawnAt = now + (runtime.species.rank === "comum" ? 20000 : 300000);
    let winner = null;
    for (const [sessionId, contribution] of runtime.contributions) {
      if (!this.characterSessions.has(sessionId)) continue;
      if (!winner || contribution.damage > winner.contribution.damage) winner = { sessionId, contribution };
    }
    if (winner) {
      const stats = calculateMonsterStats(runtime.species, monstersData);
      for (const sessionId of this.groupRewardRecipients(winner.sessionId, monster, runtime)) {
        const session = this.characterSessions.get(sessionId);
        this.setActivity(sessionId, "combat", now);
        session.recentKills.push(now);
        this.grantExperience(sessionId, stats.experience);
        this.addEteritas(sessionId, eteritaForMonster(runtime.species));
        this.rollDrops(sessionId, runtime.species, monster.x, monster.y);
        this.saveCharacter(sessionId);
      }
    }
    if (runtime.species.rank === "chefe") {
      for (const [sessionId] of runtime.contributions) {
        const session = this.characterSessions.get(sessionId);
        const player = this.state.players.get(sessionId);
        if (!session || !player || player.dead || player.mapId !== monster.mapId) continue;
        this.db.prepare("INSERT OR IGNORE INTO boss_defeats(character_id, boss_id, defeated_at) VALUES (?, ?, ?)")
          .run(session.characterId, runtime.species.id, now);
        session.bosses.add(runtime.species.id);
      }
    }
    for (const sessionId of runtime.contributions.keys()) {
      this.updateMissionObjectives(sessionId, runtime.species.rank === "chefe" ? "derrotar_chefe" : "matar", { monstroId: runtime.species.id });
    }
    runtime.contributions.clear();
    this.state.players.forEach((player, sessionId) => {
      const session = this.characterSessions.get(sessionId);
      if (player.targetId === monsterId) player.targetId = "";
      if (session?.manualTargetId === monsterId) session.manualTargetId = null;
    });
  }

  sendSocialStates(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const groupId = this.groupMembership(session.characterId);
    const group = groupId ? this.db.prepare("SELECT * FROM game_groups WHERE id = ?").get(groupId) : null;
    session.client.send("groupState", {
      group: group ? {
        id: group.id,
        leaderId: group.leader_character_id,
        members: this.db.prepare("SELECT character_id FROM group_members WHERE group_id = ?").all(groupId).map((member) => ({
          id: member.character_id,
          name: this.db.prepare("SELECT name FROM characters WHERE id = ?").get(member.character_id)?.name,
        })),
      } : null,
      invites: this.db.prepare("SELECT * FROM group_invites WHERE invitee_character_id = ? AND expires_at > ?").all(session.characterId, Date.now()).map((invite) => ({
        id: invite.id,
        groupId: invite.group_id,
        inviterName: this.db.prepare("SELECT name FROM characters WHERE id = ?").get(invite.inviter_character_id)?.name,
        expiresAt: invite.expires_at,
      })),
    });
    this.sendMarketState(sessionId);
    this.sendMailState(sessionId);
  }

  sendMarketState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const offers = this.db.prepare("SELECT * FROM market_offers WHERE status = 'active' ORDER BY created_at DESC LIMIT 50").all().map((offer) => ({
      id: offer.id,
      sellerId: offer.seller_character_id,
      sellerName: this.db.prepare("SELECT name FROM characters WHERE id = ?").get(offer.seller_character_id)?.name,
      item: parseJson(offer.item_json),
      quantity: offer.quantity,
      unitPrice: offer.unit_price,
      expiresAt: offer.expires_at,
    }));
    session.client.send("marketState", { offers });
  }

  sendMailState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const messages = this.db.prepare("SELECT * FROM mail_messages WHERE recipient_character_id = ? ORDER BY created_at DESC").all(session.characterId).map((mail) => ({
      id: mail.id,
      senderName: mail.sender_character_id ? this.db.prepare("SELECT name FROM characters WHERE id = ?").get(mail.sender_character_id)?.name : "Sistema",
      body: mail.body,
      eteritas: mail.eteritas,
      createdAt: mail.created_at,
      attachments: this.db.prepare("SELECT * FROM mail_attachments WHERE mail_id = ?").all(mail.id).map((attachment) => ({
        id: attachment.id,
        item: parseJson(attachment.item_json),
        quantity: attachment.quantity,
      })),
    }));
    session.client.send("mailState", { messages });
  }

  groupInvite(sessionId, characterName) {
    const session = this.characterSessions.get(sessionId);
    if (!session || this.state.players.get(sessionId).level < 5 || typeof characterName !== "string") return;
    const target = this.db.prepare("SELECT * FROM characters WHERE name = ?").get(characterName.trim());
    if (!target || target.id === session.characterId || this.groupMembership(target.id)) return;
    let groupId = this.groupMembership(session.characterId);
    if (!groupId) {
      groupId = randomUUID();
      this.db.prepare("INSERT INTO game_groups(id, leader_character_id, created_at) VALUES (?, ?, ?)").run(groupId, session.characterId, Date.now());
      this.db.prepare("INSERT INTO group_members(group_id, character_id) VALUES (?, ?)").run(groupId, session.characterId);
    } else {
      const group = this.db.prepare("SELECT leader_character_id FROM game_groups WHERE id = ?").get(groupId);
      if (group.leader_character_id !== session.characterId) return;
    }
    const count = this.db.prepare("SELECT COUNT(*) AS total FROM group_members WHERE group_id = ?").get(groupId).total;
    if (count >= 5) return;
    this.db.prepare("DELETE FROM group_invites WHERE invitee_character_id = ? AND group_id = ?").run(target.id, groupId);
    this.db.prepare("INSERT INTO group_invites(id, group_id, inviter_character_id, invitee_character_id, expires_at) VALUES (?, ?, ?, ?, ?)")
      .run(randomUUID(), groupId, session.characterId, target.id, Date.now() + 60000);
    for (const [otherId, other] of this.characterSessions) {
      if (other.characterId === target.id || other.characterId === session.characterId) this.sendSocialStates(otherId);
    }
  }

  groupAccept(sessionId, inviteId) {
    const session = this.characterSessions.get(sessionId);
    const invite = this.db.prepare("SELECT * FROM group_invites WHERE id = ? AND invitee_character_id = ? AND expires_at > ?").get(inviteId, session?.characterId, Date.now());
    if (!session || !invite || this.groupMembership(session.characterId)) return;
    if (this.db.prepare("SELECT COUNT(*) AS total FROM group_members WHERE group_id = ?").get(invite.group_id).total >= 5) return;
    this.db.prepare("INSERT INTO group_members(group_id, character_id) VALUES (?, ?)").run(invite.group_id, session.characterId);
    this.db.prepare("DELETE FROM group_invites WHERE id = ?").run(inviteId);
    for (const otherId of this.characterSessions.keys()) this.sendSocialStates(otherId);
  }

  groupLeave(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const groupId = session ? this.groupMembership(session.characterId) : null;
    if (!groupId) return;
    this.db.prepare("DELETE FROM group_members WHERE character_id = ?").run(session.characterId);
    const remaining = this.db.prepare("SELECT COUNT(*) AS total FROM group_members WHERE group_id = ?").get(groupId).total;
    if (remaining <= 1) this.db.prepare("DELETE FROM game_groups WHERE id = ?").run(groupId);
    else {
      const group = this.db.prepare("SELECT leader_character_id FROM game_groups WHERE id = ?").get(groupId);
      if (group.leader_character_id === session.characterId) {
        const next = this.db.prepare("SELECT character_id FROM group_members WHERE group_id = ? LIMIT 1").get(groupId);
        this.db.prepare("UPDATE game_groups SET leader_character_id = ? WHERE id = ?").run(next.character_id, groupId);
      }
    }
    for (const otherId of this.characterSessions.keys()) this.sendSocialStates(otherId);
  }

  groupRemove(sessionId, characterId) {
    const session = this.characterSessions.get(sessionId);
    const groupId = session ? this.groupMembership(session.characterId) : null;
    const group = groupId ? this.db.prepare("SELECT * FROM game_groups WHERE id = ?").get(groupId) : null;
    if (!group || group.leader_character_id !== session.characterId || characterId === session.characterId) return;
    this.db.prepare("DELETE FROM group_members WHERE character_id = ? AND group_id = ?").run(characterId, groupId);
    if (this.db.prepare("SELECT COUNT(*) AS total FROM group_members WHERE group_id = ?").get(groupId).total <= 1) {
      this.db.prepare("DELETE FROM game_groups WHERE id = ?").run(groupId);
    }
    for (const otherId of this.characterSessions.keys()) this.sendSocialStates(otherId);
  }

  groupTransfer(sessionId, characterId) {
    const session = this.characterSessions.get(sessionId);
    const groupId = session ? this.groupMembership(session.characterId) : null;
    const group = groupId ? this.db.prepare("SELECT * FROM game_groups WHERE id = ?").get(groupId) : null;
    if (!group || group.leader_character_id !== session.characterId || !this.db.prepare("SELECT character_id FROM group_members WHERE group_id = ? AND character_id = ?").get(groupId, characterId)) return;
    this.db.prepare("UPDATE game_groups SET leader_character_id = ? WHERE id = ?").run(characterId, groupId);
    for (const otherId of this.characterSessions.keys()) this.sendSocialStates(otherId);
  }

  changeCharacterBalance(characterId, delta) {
    const current = this.db.prepare("SELECT eteritas FROM characters WHERE id = ?").get(characterId).eteritas;
    const next = Math.max(0, Math.min(MAX_ETERITAS, current + Math.floor(delta)));
    this.db.prepare("UPDATE characters SET eteritas = ? WHERE id = ?").run(next, characterId);
    for (const [sessionId, session] of this.characterSessions) {
      if (session.characterId === characterId) this.state.players.get(sessionId).eteritas = next;
    }
    return next - current;
  }

  mailboxCount(characterId) {
    return this.db.prepare("SELECT COUNT(*) AS total FROM mail_messages WHERE recipient_character_id = ?").get(characterId).total;
  }

  createMail(recipientId, body, eteritas, items, senderId = null) {
    if (this.mailboxCount(recipientId) >= 50) return false;
    const mailId = randomUUID();
    const now = Date.now();
    this.db.prepare("INSERT INTO mail_messages(id, sender_character_id, recipient_character_id, body, eteritas, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(mailId, senderId, recipientId, String(body).slice(0, 300), eteritas, now, now + 30 * 86400000);
    for (const entry of items) {
      this.db.prepare("INSERT INTO mail_attachments(id, mail_id, item_json, quantity) VALUES (?, ?, ?, ?)")
        .run(randomUUID(), mailId, JSON.stringify(entry.item), entry.quantity);
    }
    return mailId;
  }

  marketPublish(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const item = session?.inventory.find((candidate) => candidate.instanceId === data?.instanceId && !candidate.equippedSlot);
    const quantity = data?.quantity ?? 1;
    const unitPrice = data?.unitPrice;
    if (!session || !player || !item || player.level < 10 || mapsById.get(player.mapId)?.tipo !== "cidade") return;
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > item.quantity || (item.itemType === "equipment" && quantity !== 1)) return;
    if (!Number.isInteger(unitPrice) || unitPrice < 1 || unitPrice > 1000000) return;
    if (this.db.prepare("SELECT COUNT(*) AS total FROM market_offers WHERE seller_character_id = ? AND status = 'active'").get(session.characterId).total >= 5) return;
    const totalPrice = unitPrice * quantity;
    const fee = marketPublicationFee(totalPrice);
    if (player.eteritas < fee) return session.client.send("actionError", { message: "Eteritas insuficientes para a tarifa." });
    const offerId = randomUUID();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.addEteritas(sessionId, -fee);
      const publicEntry = publicItem(item);
      this.removeInventoryQuantity(session, item, quantity);
      this.db.prepare(`INSERT INTO market_offers(id, seller_character_id, seller_account_id, item_json, quantity, unit_price, status, created_at, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`)
        .run(offerId, session.characterId, session.accountId, JSON.stringify(publicEntry), quantity, unitPrice, Date.now(), Date.now() + 72 * 3600000);
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.saveCharacter(sessionId);
      for (const otherId of this.characterSessions.keys()) this.sendMarketState(otherId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  marketBuy(sessionId, offerId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const offer = this.db.prepare("SELECT * FROM market_offers WHERE id = ? AND status = 'active'").get(offerId);
    if (!session || !player || !offer || offer.expires_at <= Date.now() || offer.seller_account_id === session.accountId) return;
    if (player.level < 10 || mapsById.get(player.mapId)?.tipo !== "cidade") return;
    const total = offer.unit_price * offer.quantity;
    if (player.eteritas < total || this.mailboxCount(session.characterId) >= 50) return session.client.send("actionError", { message: "Saldo ou espaço no correio insuficiente." });
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.changeCharacterBalance(session.characterId, -total);
      this.changeCharacterBalance(offer.seller_character_id, total - marketSaleTax(total));
      const created = this.createMail(session.characterId, "Compra no mercado", 0, [{ item: parseJson(offer.item_json), quantity: offer.quantity }]);
      if (!created) throw new Error("MAILBOX_FULL");
      this.db.prepare("UPDATE market_offers SET status = 'sold', buyer_character_id = ? WHERE id = ?").run(session.characterId, offerId);
      this.db.exec("COMMIT");
      this.saveCharacter(sessionId);
      for (const otherId of this.characterSessions.keys()) this.sendSocialStates(otherId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  marketCancel(sessionId, offerId) {
    const session = this.characterSessions.get(sessionId);
    const offer = this.db.prepare("SELECT * FROM market_offers WHERE id = ? AND seller_character_id = ? AND status = 'active'").get(offerId, session?.characterId);
    if (!session || !offer || this.mailboxCount(session.characterId) >= 50) return;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.createMail(session.characterId, "Oferta cancelada", 0, [{ item: parseJson(offer.item_json), quantity: offer.quantity }]);
      this.db.prepare("UPDATE market_offers SET status = 'cancelled' WHERE id = ?").run(offerId);
      this.db.exec("COMMIT");
      for (const otherId of this.characterSessions.keys()) this.sendSocialStates(otherId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  expireMarketOffers(now) {
    const expired = this.db.prepare("SELECT * FROM market_offers WHERE status = 'active' AND expires_at <= ?").all(now);
    for (const offer of expired) {
      if (this.mailboxCount(offer.seller_character_id) >= 50) continue;
      this.db.exec("BEGIN IMMEDIATE");
      try {
        this.createMail(offer.seller_character_id, "Oferta expirada", 0, [{ item: parseJson(offer.item_json), quantity: offer.quantity }]);
        this.db.prepare("UPDATE market_offers SET status = 'expired' WHERE id = ?").run(offer.id);
        this.db.exec("COMMIT");
      } catch {
        this.db.exec("ROLLBACK");
      }
    }
  }

  mailSend(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const recipient = this.db.prepare("SELECT * FROM characters WHERE name = ?").get(String(data?.recipientName ?? "").trim());
    const body = String(data?.body ?? "").trim().slice(0, 300);
    const eteritas = data?.eteritas ?? 0;
    const entries = Array.isArray(data?.items) ? data.items.slice(0, 5) : [];
    if (!session || !player || !recipient || player.level < 5 || !Number.isInteger(eteritas) || eteritas < 0 || eteritas > 100000 || player.eteritas < eteritas) return;
    if (this.mailboxCount(recipient.id) >= 50 || (!body && !eteritas && !entries.length)) return;
    const attachments = [];
    for (const entry of entries) {
      const item = session.inventory.find((candidate) => candidate.instanceId === entry.instanceId && !candidate.equippedSlot);
      const quantity = entry.quantity ?? 1;
      if (!item || !Number.isInteger(quantity) || quantity <= 0 || quantity > item.quantity || (item.itemType === "equipment" && quantity !== 1)) return;
      attachments.push({ item: publicItem(item), quantity, source: item });
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const attachment of attachments) this.removeInventoryQuantity(session, attachment.source, attachment.quantity);
      this.addEteritas(sessionId, -eteritas);
      this.createMail(recipient.id, body, eteritas, attachments, session.characterId);
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.saveCharacter(sessionId);
      for (const [otherId, other] of this.characterSessions) {
        if (other.characterId === recipient.id) this.sendMailState(otherId);
      }
      this.sendMailState(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  mailWithdraw(sessionId, mailId) {
    const session = this.characterSessions.get(sessionId);
    const mail = this.db.prepare("SELECT * FROM mail_messages WHERE id = ? AND recipient_character_id = ?").get(mailId, session?.characterId);
    if (!session || !mail) return;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const attachments = this.db.prepare("SELECT * FROM mail_attachments WHERE mail_id = ?").all(mailId);
      for (const attachment of attachments) {
        const item = parseJson(attachment.item_json);
        item.quantity = attachment.quantity;
        const added = item.itemType !== "equipment" ? this.addMaterial(session, item).added : Number(this.addEquipment(session, item));
        if (!added) continue;
        if (added >= attachment.quantity) this.db.prepare("DELETE FROM mail_attachments WHERE id = ?").run(attachment.id);
        else this.db.prepare("UPDATE mail_attachments SET quantity = quantity - ? WHERE id = ?").run(added, attachment.id);
      }
      const addedEteritas = this.addEteritas(sessionId, mail.eteritas);
      this.db.prepare("UPDATE mail_messages SET eteritas = eteritas - ?, read_at = COALESCE(read_at, ?) WHERE id = ?").run(addedEteritas, Date.now(), mailId);
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.sendMailState(sessionId);
      this.saveCharacter(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  mailDelete(sessionId, mailId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const pendingItems = this.db.prepare("SELECT COUNT(*) AS total FROM mail_attachments WHERE mail_id = ?").get(mailId).total;
    const mail = this.db.prepare("SELECT eteritas FROM mail_messages WHERE id = ? AND recipient_character_id = ?").get(mailId, session.characterId);
    if (!mail || mail.eteritas > 0 || pendingItems > 0) return;
    this.db.prepare("DELETE FROM mail_messages WHERE id = ?").run(mailId);
    this.sendMailState(sessionId);
  }

  commonMaterialItems(session) {
    const ids = new Set([
      ...inventoryData.materiais.comuns.map((item) => item.item_id),
      ...professionsData.recursos.comuns_adicionais.map((item) => item.item_id),
    ]);
    return session.inventory.filter((item) => !item.equippedSlot && ids.has(item.itemId));
  }

  refineItem(sessionId, instanceId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const item = session?.inventory.find((candidate) => candidate.instanceId === instanceId && candidate.itemType === "equipment");
    if (!session || !player || !item || item.refineLevel >= 10 || mapsById.get(player.mapId)?.tipo !== "cidade" || Date.now() < session.combatUntil) return;
    const cost = refinementCost(item);
    const chance = refinementData.refino.chances_por_refino_destino.find((entry) => entry.destino === cost.destination).chance_percentual;
    const materials = this.commonMaterialItems(session);
    if (player.eteritas < cost.eteritas || materials.reduce((sum, material) => sum + material.quantity, 0) < cost.materials) {
      return session.client.send("actionError", { message: "Eteritas ou materiais insuficientes." });
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.addEteritas(sessionId, -cost.eteritas);
      let remaining = cost.materials;
      for (const material of materials) {
        const amount = Math.min(remaining, material.quantity);
        this.removeInventoryQuantity(session, material, amount);
        remaining -= amount;
        if (!remaining) break;
      }
      if (Math.random() * 100 < chance) item.refineLevel = cost.destination;
      item.bonuses = equipmentBonuses(item);
      this.saveItem(session.characterId, item);
      this.db.exec("COMMIT");
      this.recalculatePlayer(sessionId);
      this.sendInventory(sessionId);
      this.saveCharacter(sessionId);
      session.client.send("refineResult", { success: item.refineLevel === cost.destination, refineLevel: item.refineLevel });
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  insertGem(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const equipment = session?.inventory.find((candidate) => candidate.instanceId === data?.instanceId && candidate.itemType === "equipment");
    const gem = session?.inventory.find((candidate) => candidate.instanceId === data?.gemInstanceId && gemDefinition(candidate.itemId));
    if (!session || !player || !equipment || !gem || mapsById.get(player.mapId)?.tipo !== "cidade" || Date.now() < session.combatUntil) return;
    const capacity = refinementData.gemas.encaixes_por_raridade[equipment.rarity] ?? 0;
    const type = gemDefinition(gem.itemId).type;
    equipment.sockets ??= [];
    if (equipment.sockets.length >= capacity || equipment.sockets.some((itemId) => gemDefinition(itemId)?.type === type)) {
      return session.client.send("actionError", { message: "Nenhum encaixe compatível disponível." });
    }
    this.removeInventoryQuantity(session, gem, 1);
    equipment.sockets.push(gem.itemId);
    equipment.bonuses = equipmentBonuses(equipment);
    this.saveItem(session.characterId, equipment);
    this.recalculatePlayer(sessionId);
    this.sendInventory(sessionId);
    this.saveCharacter(sessionId);
  }

  removeGem(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const equipment = session?.inventory.find((candidate) => candidate.instanceId === data?.instanceId && candidate.itemType === "equipment");
    const itemId = data?.itemId;
    if (!session || !equipment || !equipment.sockets?.includes(itemId)) return;
    const added = this.addMaterial(session, {
      itemId,
      itemType: "material",
      name: itemId.replaceAll("_", " "),
      quantity: 1,
      itemLevel: 0,
      rarity: "comum",
      slot: null,
      bonuses: {},
      equippedSlot: null,
    }).added;
    if (!added) return session.client.send("actionError", { message: "Inventário cheio." });
    equipment.sockets.splice(equipment.sockets.indexOf(itemId), 1);
    equipment.bonuses = equipmentBonuses(equipment);
    this.saveItem(session.characterId, equipment);
    this.recalculatePlayer(sessionId);
    this.sendInventory(sessionId);
    this.saveCharacter(sessionId);
  }

  fuseGems(sessionId, itemId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const gem = gemDefinition(itemId);
    if (!session || !player || !gem || gem.tier >= 3) return;
    const cost = 500 * gem.tier;
    const stacks = session.inventory.filter((item) => !item.equippedSlot && item.itemId === itemId);
    if (player.eteritas < cost || stacks.reduce((sum, item) => sum + item.quantity, 0) < 3) return;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.addEteritas(sessionId, -cost);
      let remaining = 3;
      for (const stack of stacks) {
        const amount = Math.min(remaining, stack.quantity);
        this.removeInventoryQuantity(session, stack, amount);
        remaining -= amount;
        if (!remaining) break;
      }
      const nextId = itemId.replace(/_t[123]$/, `_t${gem.tier + 1}`);
      this.addMaterial(session, {
        itemId: nextId,
        itemType: "material",
        name: nextId.replaceAll("_", " "),
        quantity: 1,
        itemLevel: 0,
        rarity: "comum",
        slot: null,
        bonuses: {},
        equippedSlot: null,
      });
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.saveCharacter(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  sendDailyState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const character = this.db.prepare("SELECT daily_cycle_day, daily_last_claim, daily_pending_json FROM characters WHERE id = ?").get(session.characterId);
    session.client.send("dailyState", {
      day: character.daily_cycle_day,
      lastClaim: character.daily_last_claim,
      available: character.daily_last_claim !== new Date().toISOString().slice(0, 10) || Boolean(character.daily_pending_json),
      pending: parseJson(character.daily_pending_json),
    });
  }

  claimDaily(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.level < 5) return;
    const character = this.db.prepare("SELECT * FROM characters WHERE id = ?").get(session.characterId);
    const today = new Date().toISOString().slice(0, 10);
    let pending = parseJson(character.daily_pending_json);
    if (!pending) {
      if (character.daily_last_claim === today) return;
      const reward = refinementData.recompensas_diarias.tabela.find((entry) => entry.dia === character.daily_cycle_day);
      const types = refinementData.gemas.tipos.map((gem) => gem.item_id_base);
      pending = {
        eteritas: reward.eteritas,
        gems: Array.from({ length: reward.gemas_tier_1 }, () => `${types[Math.floor(Math.random() * types.length)]}_t1`),
      };
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.addEteritas(sessionId, pending.eteritas);
      pending.eteritas = 0;
      const remainingGems = [];
      for (const itemId of pending.gems) {
        const added = this.addMaterial(session, {
          itemId,
          itemType: "material",
          name: itemId.replaceAll("_", " "),
          quantity: 1,
          itemLevel: 0,
          rarity: "comum",
          slot: null,
          bonuses: {},
          equippedSlot: null,
        }).added;
        if (!added) remainingGems.push(itemId);
      }
      pending.gems = remainingGems;
      if (pending.gems.length && this.mailboxCount(session.characterId) < 50) {
        this.createMail(session.characterId, "Recompensa diária", 0, pending.gems.map((itemId) => ({
          item: { itemId, itemType: "material", name: itemId.replaceAll("_", " "), itemLevel: 0, rarity: "comum", slot: null, bonuses: {}, equippedSlot: null },
          quantity: 1,
        })));
        pending.gems = [];
      }
      const complete = pending.eteritas === 0 && pending.gems.length === 0;
      this.db.prepare("UPDATE characters SET daily_cycle_day = ?, daily_last_claim = ?, daily_pending_json = ? WHERE id = ?")
        .run(complete ? character.daily_cycle_day % 7 + 1 : character.daily_cycle_day, today, complete ? null : JSON.stringify(pending), session.characterId);
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.sendDailyState(sessionId);
      this.saveCharacter(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  rollDrops(sessionId, monsterSpecies, x, y) {
    const commonTable = inventoryData.tabelas_drops.comuns.find((table) => table.id === monsterSpecies.tabela_drops_id);
    if (monsterSpecies.rank === "comum") {
      const roll = Math.random();
      if (roll < 0.25) this.spawnMaterialDrop(sessionId, commonTable.material_id, x, y);
      else if (roll < 0.30) this.spawnDrop(sessionId, generateEquipment(monsterSpecies.nivel, inventoryData), x, y);
      return;
    }
    const bossTable = inventoryData.tabelas_drops.chefes.find((table) => table.id === monsterSpecies.tabela_drops_id);
    this.spawnMaterialDrop(sessionId, bossTable.material_id, x, y);
    this.spawnDrop(sessionId, generateEquipment(monsterSpecies.nivel, inventoryData, Math.random, "raro"), x + 12, y);
  }

  spawnMaterialDrop(sessionId, itemId, x, y) {
    const material = [...inventoryData.materiais.comuns, ...inventoryData.materiais.chefes].find((item) => item.item_id === itemId);
    if (!material) return;
    this.spawnDrop(sessionId, {
      itemId,
      itemType: "material",
      name: material.nome,
      quantity: 1,
      itemLevel: 0,
      rarity: "comum",
      slot: null,
      bonuses: {},
      equippedSlot: null,
    }, x, y);
  }

  spawnDrop(sessionId, item, x, y) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    const id = randomUUID();
    const drop = { id, ownerCharacterId: session.characterId, mapId: this.state.players.get(sessionId).mapId, x, y, item, expiresAt: Date.now() + 120000 };
    this.drops.set(id, drop);
    session.client.send("dropSpawn", { id, x, y, mapId: drop.mapId, item: publicItem(item), expiresAt: drop.expiresAt });
  }

  saveItem(characterId, item) {
    const now = Date.now();
    this.db.prepare(`
      INSERT INTO inventory_items(instance_id, character_id, item_id, item_type, name, quantity,
        item_level, rarity, slot, bonuses_json, base_bonuses_json, refine_level, sockets_json, equipped_slot, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(instance_id) DO UPDATE SET quantity = excluded.quantity,
        bonuses_json = excluded.bonuses_json, base_bonuses_json = excluded.base_bonuses_json,
        refine_level = excluded.refine_level, sockets_json = excluded.sockets_json,
        equipped_slot = excluded.equipped_slot, updated_at = excluded.updated_at
    `).run(
      item.instanceId, characterId, item.itemId, item.itemType, item.name, item.quantity,
      item.itemLevel, item.rarity, item.slot, JSON.stringify(item.bonuses), JSON.stringify(item.baseBonuses ?? item.bonuses),
      item.refineLevel ?? 0, JSON.stringify(item.sockets ?? []), item.equippedSlot, now, now,
    );
  }

  inventoryUsed(session) {
    return session.inventory.filter((item) => !item.equippedSlot).length;
  }

  addMaterial(session, material) {
    let remaining = material.quantity;
    const original = remaining;
    for (const item of session.inventory.filter((candidate) => !candidate.equippedSlot && candidate.itemType !== "equipment" && candidate.itemId === material.itemId && candidate.quantity < 99)) {
      const added = Math.min(99 - item.quantity, remaining);
      item.quantity += added;
      remaining -= added;
      this.saveItem(session.characterId, item);
      if (!remaining) break;
    }
    while (remaining > 0 && this.inventoryUsed(session) < INVENTORY_CAPACITY) {
      const item = { ...material, instanceId: randomUUID(), quantity: Math.min(99, remaining), equippedSlot: null };
      session.inventory.push(item);
      this.saveItem(session.characterId, item);
      remaining -= item.quantity;
    }
    const added = original - remaining;
    if (added > 0) this.updateMissionObjectives(session.sessionId, "coletar", { itemId: material.itemId, quantity: added });
    return { added, omitted: remaining };
  }

  addEquipment(session, equipment) {
    if (this.inventoryUsed(session) >= INVENTORY_CAPACITY) return false;
    const item = { ...equipment, instanceId: equipment.instanceId ?? randomUUID(), quantity: 1, equippedSlot: null };
    session.inventory.push(item);
    this.saveItem(session.characterId, item);
    this.updateMissionObjectives(session.sessionId, "coletar", { itemId: item.itemId, quantity: 1 });
    return true;
  }

  sendInventory(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session) return;
    session.client.send("inventory", {
      capacity: INVENTORY_CAPACITY,
      used: this.inventoryUsed(session),
      items: session.inventory.map(publicItem),
    });
  }

  collectDrop(sessionId, dropId, automatic = false) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const drop = this.drops.get(dropId);
    if (!session || !player || !drop || drop.ownerCharacterId !== session.characterId || drop.mapId !== player.mapId || player.dead) return;
    if (distanceInTiles(player, drop) > 4) return;
    let added = 0;
    if (drop.item.itemType === "material") added = this.addMaterial(session, drop.item).added;
    else added = Number(this.addEquipment(session, drop.item));
    if (!added) {
      if (!automatic) session.client.send("actionError", { message: "Inventário cheio." });
      return;
    }
    this.drops.delete(dropId);
    session.client.send("dropRemove", { dropId });
    session.client.send("loot", { item: publicItem(drop.item), quantity: added });
    this.sendInventory(sessionId);
  }

  equipItem(sessionId, instanceId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const item = session?.inventory.find((candidate) => candidate.instanceId === instanceId && candidate.itemType === "equipment");
    if (!session || !player || !item || item.equippedSlot || Date.now() < session.combatUntil) return;
    if (player.level < item.itemLevel || !EQUIPMENT_SLOTS.has(item.slot)) return session.client.send("actionError", { message: "Requisitos do equipamento não atendidos." });
    const previous = session.inventory.find((candidate) => candidate.equippedSlot === item.slot);
    if (previous) {
      previous.equippedSlot = null;
      this.saveItem(session.characterId, previous);
    }
    item.equippedSlot = item.slot;
    this.saveItem(session.characterId, item);
    this.recalculatePlayer(sessionId);
    this.sendInventory(sessionId);
    this.saveCharacter(sessionId);
  }

  unequipItem(sessionId, instanceId) {
    const session = this.characterSessions.get(sessionId);
    const item = session?.inventory.find((candidate) => candidate.instanceId === instanceId && candidate.equippedSlot);
    if (!session || !item || Date.now() < session.combatUntil) return;
    if (this.inventoryUsed(session) >= INVENTORY_CAPACITY) return session.client.send("actionError", { message: "Inventário cheio." });
    item.equippedSlot = null;
    this.saveItem(session.characterId, item);
    this.recalculatePlayer(sessionId);
    this.sendInventory(sessionId);
    this.saveCharacter(sessionId);
  }

  toggleAutoAttack(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead) return;
    player.autoAttack = typeof data?.enabled === "boolean" ? data.enabled : !player.autoAttack;
    if (!player.autoAttack) {
      player.targetId = "";
      session.manualTargetId = null;
    } else {
      player.autoGather = false;
      this.cancelGathering(sessionId);
      session.activitySince = Date.now();
      this.setActivity(sessionId, player.mapId === initialMap.id && player.level < 5 ? "training" : "combat");
    }
    this.saveCharacter(sessionId);
  }

  toggleAutoCollect(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead) return;
    player.autoCollect = typeof data?.enabled === "boolean" ? data.enabled : !player.autoCollect;
    this.saveCharacter(sessionId);
  }

  allocateAttribute(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const points = data?.points ?? 1;
    if (!session || !player || !ATTRIBUTE_IDS.has(data?.attribute) || !Number.isInteger(points) || points <= 0) return;
    if (Date.now() < session.combatUntil) return session.client.send("actionError", { message: "Distribua atributos somente fora de combate." });
    if (player.pendingAttributePoints < points) return;
    session.attributes[data.attribute] += points;
    player.pendingAttributePoints -= points;
    this.recalculatePlayer(sessionId);
    this.saveCharacter(sessionId);
  }

  saveProfession(session, profession) {
    this.db.prepare("UPDATE character_professions SET level = ?, experience_total = ?, tool_tier = ? WHERE character_id = ? AND profession_id = ?")
      .run(profession.level, profession.experienceTotal, profession.toolTier, session.characterId, profession.id);
  }

  sendProfessionState(sessionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;
    session.client.send("professionState", {
      selectedProfessionId: session.selectedProfessionId,
      selectedNodeId: session.selectedNodeId,
      autoGather: player.autoGather,
      gathering: session.gathering,
      professions: session.professions.map((profession) => ({
        ...profession,
        ...professionProgress(profession.experienceTotal, profession.level),
      })),
    });
  }

  selectProfession(sessionId, professionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || Date.now() < session.combatUntil || !session.professions.some((profession) => profession.id === professionId)) return;
    session.selectedProfessionId = professionId;
    session.selectedNodeId = null;
    player.autoGather = false;
    this.cancelGathering(sessionId);
    this.sendProfessionState(sessionId);
    this.saveCharacter(sessionId);
  }

  toggleAutoGather(sessionId, data) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead || player.level < 5) return;
    player.autoGather = typeof data?.enabled === "boolean" ? data.enabled : !player.autoGather;
    if (player.autoGather) {
      player.autoAttack = false;
      player.targetId = "";
      session.gatherRetryAt = 0;
      this.setActivity(sessionId, "gathering");
    } else this.cancelGathering(sessionId);
    this.sendProfessionState(sessionId);
    this.saveCharacter(sessionId);
  }

  cancelGathering(sessionId) {
    const session = this.characterSessions.get(sessionId);
    if (!session?.gathering) return;
    session.gathering = null;
    this.sendProfessionState(sessionId);
  }

  startGathering(sessionId, nodeId, automatic = false) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const node = this.state.gatheringNodes.get(nodeId);
    const catalog = gatheringNodeById(professionsData, nodeId);
    const profession = session?.professions.find((candidate) => candidate.id === session.selectedProfessionId);
    if (!session || !player || !node || !catalog || !node.available || !profession || player.dead) return false;
    const fail = (message) => {
      if (!automatic) session.client.send("actionError", { message });
      return false;
    };
    if (node.mapId !== player.mapId || node.professionId !== session.selectedProfessionId) return fail("Selecione a profissão correspondente.");
    if (profession.level < catalog.nivel_minimo_profissao) return fail(`Profissão nível ${catalog.nivel_minimo_profissao} necessária.`);
    if (Date.now() < session.combatUntil) return fail("Colete somente fora de combate.");
    if (distanceInTiles(player, node) > 1.05) return fail("Aproxime-se do ponto de coleta.");
    if (session.gathering) return false;
    this.cancelFastTravel(sessionId);
    session.selectedNodeId = nodeId;
    session.gathering = {
      nodeId,
      professionId: profession.id,
      startedAt: Date.now(),
      completeAt: Date.now() + collectionSeconds(professionsData, profession.toolTier) * 1000,
    };
    this.setActivity(sessionId, "gathering");
    this.sendProfessionState(sessionId);
    this.saveCharacter(sessionId);
    return true;
  }

  updateAutomaticGathering(sessionId, now) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player?.autoGather || player.dead || now < session.gatherRetryAt || session.gathering || now < session.combatUntil || now < player.rootedUntil) return;
    let selected = null;
    this.state.gatheringNodes.forEach((node, nodeId) => {
      if (!node.available || node.mapId !== player.mapId || node.professionId !== session.selectedProfessionId) return;
      const catalog = gatheringNodeById(professionsData, nodeId);
      const profession = session.professions.find((candidate) => candidate.id === session.selectedProfessionId);
      if (!catalog || profession.level < catalog.nivel_minimo_profissao) return;
      const distance = distanceInTiles(player, node);
      if (distance > 6 || (selected && distance >= selected.distance)) return;
      if (session.selectedNodeId === nodeId) selected = { id: nodeId, node, distance, priority: true };
      else if (!selected?.priority) selected = { id: nodeId, node, distance };
    });
    if (!selected) return;
    if (selected.distance <= 1.05) {
      this.startGathering(sessionId, selected.id, true);
      return;
    }
    const dx = selected.node.x - player.x;
    const dy = selected.node.y - player.y;
    const length = Math.hypot(dx, dy);
    const step = Math.min(length, PLAYER_SPEED * 0.1);
    const nextX = player.x + dx / length * step;
    const nextY = player.y + dy / length * step;
    const map = mapsById.get(player.mapId);
    if (canOccupy(map, nextX, nextY)) {
      player.x = nextX;
      player.y = nextY;
      session.lastMoveAt = now;
      session.client.send("positionCorrection", { x: player.x, y: player.y, mapId: player.mapId, gathering: true });
    } else session.gatherRetryAt = now + 1000;
  }

  completeGathering(sessionId, now) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const gathering = session?.gathering;
    if (!gathering || now < gathering.completeAt) return;
    const node = this.state.gatheringNodes.get(gathering.nodeId);
    const catalog = gatheringNodeById(professionsData, gathering.nodeId);
    if (!node?.available || !catalog || distanceInTiles(player, node) > 1.05 || now < session.combatUntil) {
      this.cancelGathering(sessionId);
      return;
    }
    const material = {
      itemId: catalog.item_id,
      itemType: "material",
      name: this.resourceName(catalog.item_id),
      quantity: 1,
      itemLevel: 0,
      rarity: "comum",
      slot: null,
      bonuses: {},
      equippedSlot: null,
    };
    const result = this.addMaterial(session, material);
    if (!result.added) {
      session.gathering = null;
      session.gatherRetryAt = now + 2000;
      session.client.send("actionError", { message: "Inventário cheio." });
      this.sendInventory(sessionId);
      this.sendProfessionState(sessionId);
      return;
    }
    const profession = session.professions.find((candidate) => candidate.id === gathering.professionId);
    const tool = professionsData.ferramentas.tiers.find((tier) => tier.tier === profession.toolTier);
    const rareChance = Math.min(8, 5 + (tool?.chance_rara_adicional_percentual ?? 0));
    const professionData = professionsData.profissoes.find((candidate) => candidate.id === profession.id);
    if (Math.random() * 100 < rareChance) {
      this.addMaterial(session, {
        ...material,
        itemId: professionData.recurso_raro_id,
        name: this.resourceName(professionData.recurso_raro_id),
        rarity: "raro",
      });
    }
    node.available = false;
    node.respawnAt = now + 45000;
    session.recentGathering.push(now);
    session.gatherRetryAt = now + 500;
    session.gathering = null;
    this.grantProfessionExperience(session, profession, 20 + 5 * catalog.nivel_minimo_profissao);
    this.sendInventory(sessionId);
    this.sendProfessionState(sessionId);
    this.saveCharacter(sessionId);
  }

  grantProfessionExperience(session, profession, amount) {
    const granted = Math.max(0, Math.min(amount, professionTotalForLevel(50) - profession.experienceTotal));
    if (!granted) return 0;
    profession.experienceTotal += granted;
    profession.level = professionLevelForExperience(profession.experienceTotal);
    this.saveProfession(session, profession);
    return granted;
  }

  resourceName(itemId) {
    return [...inventoryData.materiais.comuns, ...inventoryData.materiais.chefes].find((item) => item.item_id === itemId)?.nome
      ?? [...professionsData.recursos.comuns_adicionais, ...professionsData.recursos.raros].find((item) => item.item_id === itemId)?.nome
      ?? itemId;
  }

  removeInventoryQuantity(session, item, quantity) {
    item.quantity -= quantity;
    if (item.quantity > 0) {
      this.saveItem(session.characterId, item);
      return;
    }
    this.db.prepare("DELETE FROM inventory_items WHERE instance_id = ?").run(item.instanceId);
    session.inventory.splice(session.inventory.indexOf(item), 1);
  }

  upgradeTool(sessionId, professionId) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    const profession = session?.professions.find((candidate) => candidate.id === professionId);
    const next = professionsData.ferramentas.tiers.find((tier) => tier.tier === (profession?.toolTier ?? 0) + 1);
    if (!session || !player || !profession || !next || mapsById.get(player.mapId)?.tipo !== "cidade" || Date.now() < session.combatUntil) return;
    if (profession.level < next.nivel_profissao_minimo) return session.client.send("actionError", { message: `Profissão nível ${next.nivel_profissao_minimo} necessária.` });
    const commonIds = new Set(professionsData.pontos_coleta.catalogo.filter((node) => node.profissao_id === professionId).map((node) => node.item_id));
    const commonItems = session.inventory.filter((item) => !item.equippedSlot && commonIds.has(item.itemId));
    const commonTotal = commonItems.reduce((sum, item) => sum + item.quantity, 0);
    const rareId = professionsData.profissoes.find((candidate) => candidate.id === professionId).recurso_raro_id;
    const rareItems = session.inventory.filter((item) => !item.equippedSlot && item.itemId === rareId);
    const rareTotal = rareItems.reduce((sum, item) => sum + item.quantity, 0);
    const bossItem = session.inventory.find((item) => {
      const material = inventoryData.materiais.chefes.find((candidate) => candidate.item_id === item.itemId);
      return material && speciesById.get(material.monstro_id)?.nivel >= next.nivel_minimo_monstro_chefe;
    });
    if (commonTotal < next.recursos_comuns || rareTotal < (next.recursos_raros ?? 0) || (next.materiais_chefe && !bossItem)) {
      return session.client.send("actionError", { message: "Materiais insuficientes para aprimorar a ferramenta." });
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      let remaining = next.recursos_comuns;
      for (const item of commonItems) {
        const amount = Math.min(remaining, item.quantity);
        this.removeInventoryQuantity(session, item, amount);
        remaining -= amount;
        if (!remaining) break;
      }
      remaining = next.recursos_raros ?? 0;
      for (const item of rareItems) {
        const amount = Math.min(remaining, item.quantity);
        this.removeInventoryQuantity(session, item, amount);
        remaining -= amount;
        if (!remaining) break;
      }
      if (next.materiais_chefe) this.removeInventoryQuantity(session, bossItem, 1);
      profession.toolTier = next.tier;
      this.saveProfession(session, profession);
      this.db.exec("COMMIT");
      this.sendInventory(sessionId);
      this.sendProfessionState(sessionId);
      this.saveCharacter(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  applyOfflineRest(sessionId, character) {
    if (!character.disconnected_at) return;
    const session = this.characterSessions.get(sessionId);
    const reference = parseJson(character.activity_reference_json);
    const now = Date.now();
    const report = calculateOfflineRest({ character, reference, monstersData, inventoryData, professionsData, now });
    if (report.durationSeconds <= 0) {
      this.db.prepare("UPDATE characters SET disconnected_at = NULL, activity_reference_json = NULL WHERE id = ?").run(character.id);
      return;
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const granted = this.grantExperience(sessionId, report.experience, { training: report.activity === "training", silent: true });
      report.experience = granted.experience;
      report.levelsGained = granted.levels;
      this.addEteritas(sessionId, report.eteritas ?? 0);
      if (report.activity === "gathering") {
        const profession = session.professions.find((candidate) => candidate.id === reference.professionId);
        if (profession) report.professionExperience = this.grantProfessionExperience(session, profession, report.professionExperience);
      }
      const received = [];
      if (report.material?.quantity) {
        const result = this.addMaterial(session, report.material);
        report.omitted += result.omitted;
        if (result.added) received.push({ itemId: report.material.itemId, name: report.material.name, quantity: result.added });
      }
      for (const equipment of report.equipment ?? []) {
        if (this.addEquipment(session, equipment)) received.push({ itemId: equipment.itemId, name: equipment.name, quantity: 1 });
        else report.omitted += 1;
      }
      report.items = received;
      delete report.material;
      delete report.equipment;
      delete report.equivalent;
      const previousReport = parseJson(character.rest_report_json);
      const storedReport = mergeRestReports(previousReport, report);
      this.db.prepare("UPDATE characters SET rest_report_json = ?, disconnected_at = NULL, activity_reference_json = NULL WHERE id = ?")
        .run(JSON.stringify(storedReport), character.id);
      this.db.exec("COMMIT");
      session.recentKills = [];
      session.recentTraining = [];
      session.recentGathering = [];
      session.activitySince = now;
      this.saveCharacter(sessionId);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  tick(now) {
    this.state.players.forEach((player, sessionId) => {
      const session = this.characterSessions.get(sessionId);
      if (!session) return;
      player.inCombat = now < session.combatUntil;
      if (player.dead) {
        if (now >= player.respawnAt) this.respawnPlayer(sessionId, now);
        return;
      }
      if (player.shield > 0 && now >= player.shieldUntil) {
        player.shield = 0;
        player.shieldUntil = 0;
        this.sendSkillState(sessionId);
      }
      if (now >= session.nextRegenAt) {
        session.nextRegenAt = now + 1000;
        if (!player.inCombat) player.health = Math.min(player.maxHealth, player.health + Math.max(1, Math.floor(player.maxHealth * 0.05)));
        player.energy = Math.min(player.maxEnergy, player.energy + 5);
      }
      this.completeFastTravel(sessionId, now);
      this.completeGathering(sessionId, now);
      this.updateAutomaticGathering(sessionId, now);
      if (player.autoAttack) {
        const target = this.nearestTarget(sessionId);
        player.targetId = target?.id ?? "";
        if (target) this.tryAutomaticAction(sessionId, target.id);
      }
      if (player.autoCollect) {
        for (const [dropId, drop] of this.drops) {
          if (drop.ownerCharacterId === session.characterId && drop.mapId === player.mapId && distanceInTiles(player, drop) <= 4) this.collectDrop(sessionId, dropId, true);
        }
      }
    });

    this.state.monsters.forEach((monster, monsterId) => this.updateMonster(monsterId, monster, now));
    this.state.gatheringNodes.forEach((node) => {
      if (!node.available && now >= node.respawnAt) {
        node.available = true;
        node.respawnAt = 0;
      }
    });
    for (const [dropId, drop] of this.drops) {
      if (now < drop.expiresAt) continue;
      this.drops.delete(dropId);
      for (const [sessionId, session] of this.characterSessions) {
        if (session.characterId === drop.ownerCharacterId) session.client.send("dropRemove", { dropId });
      }
    }
  }

  respawnPlayer(sessionId, now) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;
    player.dead = false;
    player.respawnAt = 0;
    this.recalculatePlayer(sessionId, false);
    player.health = player.maxHealth;
    player.energy = player.maxEnergy;
    const map = mapsById.get(session.lastSafeMapId) ?? initialMap;
    const spawn = map.ressonador
      ? { x: (map.ressonador.x + 0.5) * TILE_SIZE, y: (map.ressonador.y + 0.5) * TILE_SIZE }
      : null;
    this.changePlayerMap(sessionId, map.id, spawn);
    session.nextRegenAt = now + 1000;
  }

  updateBossAbilities(monsterId, monster, now) {
    const runtime = this.monsterRuntime.get(monsterId);
    if (!runtime || monster.rank !== "chefe" || !monster.alive) return;
    if (runtime.pendingAbility) {
      if (now >= runtime.pendingAbility.executeAt) {
        const ability = runtime.pendingAbility;
        runtime.pendingAbility = null;
        monster.abilityId = "";
        monster.abilityUntil = 0;
        this.executeBossAbility(monsterId, monster, ability, now);
      }
      return;
    }
    if (!monster.targetId) return;
    const specialId = runtime.species.habilidade_adicional_id;
    const special = monstersData.habilidades_exclusivas_chefes.find((ability) => ability.id === specialId);
    const useSpecial = special && now >= runtime.nextSpecialAt;
    if (!useSpecial && now < runtime.nextImpactAt) return;
    const ability = useSpecial ? special : monstersData.impacto_de_chefe;
    if (useSpecial) runtime.nextSpecialAt = now + special.recarga_segundos * 1000;
    else runtime.nextImpactAt = now + monstersData.impacto_de_chefe.recarga_segundos * 1000;
    runtime.pendingAbility = { id: ability.id, executeAt: now + ability.aviso_segundos * 1000 };
    monster.abilityId = ability.id;
    monster.abilityUntil = runtime.pendingAbility.executeAt;
    this.broadcast("bossTelegraph", {
      mapId: monster.mapId,
      monsterId,
      abilityId: ability.id,
      x: monster.x,
      y: monster.y,
      radius: ability.raio_tiles ?? ability.alcance_tiles ?? 3,
      until: monster.abilityUntil,
    });
  }

  executeBossAbility(monsterId, monster, pending, now) {
    const runtime = this.monsterRuntime.get(monsterId);
    if (!runtime || !monster.alive) return;
    const ability = pending.id === "impacto_de_chefe"
      ? monstersData.impacto_de_chefe
      : monstersData.habilidades_exclusivas_chefes.find((candidate) => candidate.id === pending.id);
    if (!ability) return;
    const stats = calculateMonsterStats(runtime.species, monstersData);
    const multipliers = {
      impacto_de_chefe: 1.25,
      sussurros_enraizadores: 1.10,
      terremoto_de_lapis: 1.35,
      tempestade_de_vidro_solar: 1.30,
      cadeia_de_relampagos: 1.20,
      colapso_do_silencio: 1.50,
    };
    const targets = [];
    if (ability.id === "cadeia_de_relampagos") {
      const used = new Set();
      let origin = monster;
      let currentId = monster.targetId;
      while (currentId && targets.length < ability.maximo_alvos) {
        const current = this.state.players.get(currentId);
        if (current && !current.dead && current.mapId === monster.mapId && now >= current.protectionUntil && distanceInTiles(origin, current) <= 6) {
          targets.push({ sessionId: currentId, player: current });
          used.add(currentId);
          origin = current;
        }
        let nearest = null;
        this.state.players.forEach((player, sessionId) => {
          if (used.has(sessionId) || player.dead || player.mapId !== monster.mapId || now < player.protectionUntil) return;
          const distance = distanceInTiles(origin, player);
          if (distance > 6 || (nearest && distance >= nearest.distance)) return;
          nearest = { sessionId, player, distance };
        });
        currentId = nearest?.sessionId ?? null;
      }
    } else {
      this.state.players.forEach((player, sessionId) => {
        if (player.dead || player.mapId !== monster.mapId || now < player.protectionUntil || !this.canFightMonster(sessionId, monster)) return;
        if (distanceInTiles(monster, player) <= ability.raio_tiles && hasLineOfSight(mapsById.get(monster.mapId), monster, player)) targets.push({ sessionId, player });
      });
    }
    for (const { sessionId, player } of targets) {
      this.applyMonsterDamage(monsterId, monster, player, Math.floor(stats.attack * multipliers[ability.id]), now, ability.id, sessionId);
      if (ability.id === "sussurros_enraizadores") player.rootedUntil = now + ability.duracao_enraizamento_segundos * 1000;
      if (ability.id === "tempestade_de_vidro_solar") {
        player.slowedUntil = now + ability.duracao_reducao_segundos * 1000;
        player.slowPercent = ability.reducao_velocidade_percentual;
      }
      if (ability.id === "terremoto_de_lapis") this.displacePlayer(sessionId, player, monster, ability.empurrao_tiles, false);
      if (ability.id === "colapso_do_silencio") this.displacePlayer(sessionId, player, monster, ability.atracao_tiles, true);
    }
  }

  displacePlayer(sessionId, player, monster, tiles, pull) {
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const length = Math.hypot(dx, dy) || 1;
    const direction = pull ? -1 : 1;
    const map = mapsById.get(player.mapId);
    const x = player.x + dx / length * tiles * TILE_SIZE * direction;
    const y = player.y + dy / length * tiles * TILE_SIZE * direction;
    if (!canOccupy(map, x, y)) return;
    player.x = x;
    player.y = y;
    const session = this.characterSessions.get(sessionId);
    session.lastMoveAt = Date.now();
    session.client.send("positionCorrection", { x, y, mapId: player.mapId });
  }

  updateMonster(monsterId, monster, now) {
    const runtime = this.monsterRuntime.get(monsterId);
    if (!runtime?.species) return;
    if (!monster.alive) {
      if (now < monster.respawnAt) return;
      monster.alive = true;
      monster.health = monster.maxHealth;
      monster.x = monster.spawnX;
      monster.y = monster.spawnY;
      monster.targetId = "";
      monster.abilityId = "";
      monster.abilityUntil = 0;
      runtime.pendingAbility = null;
      runtime.nextImpactAt = now + 12000;
      runtime.nextSpecialAt = now + 16000;
      runtime.returning = false;
      runtime.contributions.clear();
      return;
    }
    if (monster.rank === "chefe") this.updateBossAbilities(monsterId, monster, now);
    const map = mapsById.get(monster.mapId);
    const monsterSpecies = runtime.species;
    let target = monster.targetId ? this.state.players.get(monster.targetId) : null;
    const targetValid = target && !target.dead && target.mapId === monster.mapId && now >= target.protectionUntil;
    if (!targetValid) {
      monster.targetId = "";
      target = null;
    }
    if (!target && monsterSpecies.agressao === "agressiva") {
      let nearest = null;
      this.state.players.forEach((player, sessionId) => {
        if (player.dead || player.mapId !== monster.mapId || now < player.protectionUntil || !this.canFightMonster(sessionId, monster)) return;
        const distance = distanceInTiles(monster, player);
        if (distance > (monster.rank === "chefe" ? 6 : 4) || (nearest && distance >= nearest.distance)) return;
        nearest = { sessionId, player, distance };
      });
      if (nearest) {
        monster.targetId = nearest.sessionId;
        target = nearest.player;
      }
    }
    const originDistance = Math.hypot(monster.x - monster.spawnX, monster.y - monster.spawnY) / TILE_SIZE;
    if (originDistance > 8 || (!target && originDistance > 0.1)) {
      monster.targetId = "";
      runtime.returning = true;
      runtime.contributions.clear();
    }
    if (runtime.returning) {
      const arrived = this.moveMonsterToward(monster, { x: monster.spawnX, y: monster.spawnY }, monsterSpecies, map);
      if (arrived) {
        monster.health = monster.maxHealth;
        runtime.returning = false;
      }
      return;
    }
    if (!target) return;
    const range = monsterSpecies.alcance_tiles;
    const inRange = distanceInTiles(monster, target) <= range;
    if (inRange && hasLineOfSight(map, monster, target)) {
      if (now >= runtime.nextAttackAt) this.monsterAttack(monsterId, monster, target, now);
    } else {
      this.moveMonsterToward(monster, target, monsterSpecies, map);
    }
  }

  moveMonsterToward(monster, target, monsterSpecies, map) {
    const dx = target.x - monster.x;
    const dy = target.y - monster.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 4) {
      monster.x = target.x;
      monster.y = target.y;
      return true;
    }
    const speed = monsterSpecies.rank === "chefe" ? 80 : 64;
    const step = Math.min(distance, speed * 0.1);
    const nextX = monster.x + dx / distance * step;
    const nextY = monster.y + dy / distance * step;
    if (canOccupy(map, nextX, nextY, 6)) {
      monster.x = nextX;
      monster.y = nextY;
    } else if (canOccupy(map, nextX, monster.y, 6)) monster.x = nextX;
    else if (canOccupy(map, monster.x, nextY, 6)) monster.y = nextY;
    return false;
  }

  monsterAttack(monsterId, monster, target, now) {
    const runtime = this.monsterRuntime.get(monsterId);
    if (!runtime) return;
    const stats = calculateMonsterStats(runtime.species, monstersData);
    runtime.nextAttackAt = now + (runtime.species.rank === "comum" ? 2500 : 2000);
    this.applyMonsterDamage(monsterId, monster, target, stats.attack, now, "ataque_basico");
  }

  applyMonsterDamage(monsterId, monster, target, attack, now, abilityId, targetId = monster.targetId) {
    const runtime = this.monsterRuntime.get(monsterId);
    const targetSession = this.characterSessions.get(targetId);
    if (!runtime || !targetSession) return;
    const stats = calculateMonsterStats(runtime.species, monstersData);
    const result = resolveDamage({
      attack,
      criticalChance: stats.critical,
      targetDefense: target.defense,
      targetDodge: target.dodge,
    });
    let effective = 0;
    let absorbed = 0;
    if (result.hit) {
      absorbed = Math.min(target.shield, result.damage);
      target.shield -= absorbed;
      const healthDamage = Math.min(target.health, result.damage - absorbed);
      target.health -= healthDamage;
      effective = absorbed + healthDamage;
      if (target.shield <= 0) target.shieldUntil = 0;
    }
    if (effective > 0) {
      this.cancelFastTravel(targetId);
      this.cancelGathering(targetId);
      targetSession.gatherRetryAt = now + 5000;
    }
    targetSession.combatUntil = now + 5000;
    target.inCombat = true;
    this.broadcast("combat", {
      mapId: monster.mapId,
      sourceId: monsterId,
      targetId,
      abilityId,
      hit: result.hit,
      critical: result.critical,
      damage: effective,
      absorbed,
    });
    if (target.health <= 0) this.killPlayer(targetId, now);
  }

  killPlayer(sessionId, now) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player || player.dead) return;
    player.dead = true;
    player.health = 0;
    player.respawnAt = now + 10000;
    player.autoAttack = false;
    player.autoCollect = false;
    player.autoGather = false;
    player.targetId = "";
    player.inCombat = false;
    player.shield = 0;
    player.shieldUntil = 0;
    player.rootedUntil = 0;
    player.slowedUntil = 0;
    player.slowPercent = 0;
    session.manualTargetId = null;
    session.combatUntil = 0;
    this.saveCharacter(sessionId);
    session.client.send("playerDeath", { respawnAt: player.respawnAt });
  }

  onLeave(client) {
    this.saveCharacter(client.sessionId, Date.now());
    const session = this.characterSessions.get(client.sessionId);
    if (session && this.activeAccounts.get(session.accountId) === client.sessionId) this.activeAccounts.delete(session.accountId);
    this.characterSessions.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
    this.state.monsters.forEach((monster, monsterId) => {
      if (monster.targetId === client.sessionId) monster.targetId = "";
      this.monsterRuntime.get(monsterId)?.contributions.delete(client.sessionId);
    });
  }
}
