import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { MapSchema, Schema, type } from "@colyseus/schema";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Room, Server } from "colyseus";
import express from "express";

const TILE_SIZE = 48;
const CHAT_LIMIT = 160;
const mapsData = JSON.parse(readFileSync(new URL("../../data/mapas.json", import.meta.url), "utf8"));
const mapsById = new Map(mapsData.mapas.map((map) => [map.id, map]));
const personagemData = JSON.parse(readFileSync(new URL("../../data/personagem.json", import.meta.url), "utf8"));
const appearanceCatalog = personagemData.personagem.aparencia.catalogo;
const initialMap = mapsData.mapas[0];
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const dataDirectory = new URL("../data/", import.meta.url);
mkdirSync(dataDirectory, { recursive: true });
const db = new DatabaseSync(new URL("jogo.sqlite", dataDirectory));
db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS characters (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    name_normalized TEXT NOT NULL UNIQUE,
    appearance_json TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    experience_total INTEGER NOT NULL DEFAULT 0,
    attributes_json TEXT NOT NULL,
    pending_attribute_points INTEGER NOT NULL DEFAULT 0,
    health REAL NOT NULL,
    energy REAL NOT NULL,
    map_id TEXT NOT NULL,
    last_safe_map_id TEXT NOT NULL,
    last_common_map_id TEXT NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    auto_attack INTEGER NOT NULL DEFAULT 0,
    auto_collect INTEGER NOT NULL DEFAULT 0,
    disconnected_at INTEGER,
    activity_reference_json TEXT,
    rest_report_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS characters_account_idx ON characters(account_id);
  CREATE INDEX IF NOT EXISTS sessions_account_idx ON sessions(account_id);
`);

function apiError(response, status, message) {
  return response.status(status).json({ error: message });
}

function normalizeUsername(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validCharacterName(value) {
  return typeof value === "string"
    && value === value.trim()
    && value.length >= 3
    && value.length <= 16
    && !/ {2,}/.test(value)
    && /^[\p{L}\p{N}' \-]+$/u.test(value);
}

function normalizeAppearance(value) {
  const appearance = {};
  for (const [key, allowed] of Object.entries(appearanceCatalog)) {
    appearance[key] = allowed.includes(value?.[key]) ? value[key] : allowed[0];
  }
  return appearance;
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function createSession(accountId) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
  db.prepare("INSERT INTO sessions (token_hash, account_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(hashToken(token), accountId, now + SESSION_DURATION_MS, now);
  return token;
}

function getSessionAccount(token) {
  if (typeof token !== "string" || !token) return null;
  return db.prepare(`
    SELECT accounts.id, accounts.username, sessions.token_hash
    FROM sessions JOIN accounts ON accounts.id = sessions.account_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(hashToken(token), Date.now()) ?? null;
}

function requireAuth(request, response, next) {
  const authorization = request.headers.authorization ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const account = getSessionAccount(token);
  if (!account) return apiError(response, 401, "Sessão inválida ou expirada.");

  request.account = account;
  request.tokenHash = account.token_hash;
  next();
}

function publicCharacter(row) {
  return {
    id: row.id,
    name: row.name,
    appearance: JSON.parse(row.appearance_json),
    level: row.level,
    mapId: row.map_id,
    x: row.x,
    y: row.y,
  };
}

function createCharacter(accountId, name, appearance) {
  const trimmedName = name.trim();
  const now = Date.now();
  const id = randomUUID();
  db.exec("BEGIN IMMEDIATE");
  try {
    const count = db.prepare("SELECT COUNT(*) AS total FROM characters WHERE account_id = ?").get(accountId).total;
    if (count >= 3) throw new Error("LIMIT");
    db.prepare(`
      INSERT INTO characters (
        id, account_id, name, name_normalized, appearance_json, level, experience_total,
        attributes_json, pending_attribute_points, health, energy, map_id,
        last_safe_map_id, last_common_map_id, x, y, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 1, 0, ?, 0, 170, 77, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      accountId,
      trimmedName,
      trimmedName.toLocaleLowerCase("pt-BR"),
      JSON.stringify(appearance),
      JSON.stringify({ forca: 5, agilidade: 5, intelecto: 5, vitalidade: 5 }),
      initialMap.id,
      initialMap.id,
      initialMap.id,
      initialMap.tamanho.largura * TILE_SIZE / 2,
      initialMap.tamanho.altura * TILE_SIZE / 2,
      now,
      now,
    );
    db.exec("COMMIT");
    return db.prepare("SELECT * FROM characters WHERE id = ?").get(id);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

class Player extends Schema {
  constructor() {
    super();
    this.name = "";
    this.appearance = "";
    this.mapId = "";
    this.x = 0;
    this.y = 0;
    this.flipX = false;
  }
}

type("string")(Player.prototype, "name");
type("string")(Player.prototype, "appearance");
type("string")(Player.prototype, "mapId");
type("number")(Player.prototype, "x");
type("number")(Player.prototype, "y");
type("boolean")(Player.prototype, "flipX");

class WorldState extends Schema {
  constructor() {
    super();
    this.players = new MapSchema();
  }
}

type({ map: Player })(WorldState.prototype, "players");

class WorldRoom extends Room {
  onCreate() {
    this.activeAccounts = new Map();
    this.characterSessions = new Map();
    this.setState(new WorldState());
    this.clock.setInterval(() => {
      for (const sessionId of this.characterSessions.keys()) this.saveCharacter(sessionId);
    }, 5000);

    this.onMessage("move", (client, data) => {
      const player = this.state.players.get(client.sessionId);
      const map = data && mapsById.get(data.mapId);
      if (!player || !map || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;

      player.mapId = map.id;
      player.x = Math.max(0, Math.min(map.tamanho.largura * TILE_SIZE, data.x));
      player.y = Math.max(0, Math.min(map.tamanho.altura * TILE_SIZE, data.y));
      player.flipX = Boolean(data.flipX);
    });

    this.onMessage("chat", (client, text) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || typeof text !== "string") return;

      const message = text.trim().slice(0, CHAT_LIMIT);
      if (!message) return;
      this.broadcast("chat", {
        playerId: client.sessionId,
        name: player.name,
        text: message,
      });
    });
  }

  async onJoin(client, options) {
    const account = getSessionAccount(options?.sessionToken);
    if (!account) throw new Error("Sessão inválida ou expirada.");

    const character = db.prepare("SELECT * FROM characters WHERE id = ?").get(options?.characterId);
    if (!character || character.account_id !== account.id) throw new Error("Personagem inválido.");
    if (this.activeAccounts.has(account.id)) throw new Error("Esta conta já está conectada.");

    const map = mapsById.get(character.map_id) ?? initialMap;
    const player = new Player();
    player.name = character.name;
    player.appearance = character.appearance_json;
    player.mapId = map.id;
    player.x = Math.max(0, Math.min(map.tamanho.largura * TILE_SIZE, character.x));
    player.y = Math.max(0, Math.min(map.tamanho.altura * TILE_SIZE, character.y));

    this.activeAccounts.set(account.id, client.sessionId);
    this.characterSessions.set(client.sessionId, {
      accountId: account.id,
      characterId: character.id,
      lastSafeMapId: character.last_safe_map_id,
      lastCommonMapId: character.last_common_map_id,
    });
    this.state.players.set(client.sessionId, player);
  }

  saveCharacter(sessionId, disconnectedAt = null) {
    const session = this.characterSessions.get(sessionId);
    const player = this.state.players.get(sessionId);
    if (!session || !player) return;

    const map = mapsById.get(player.mapId);
    if (map?.tipo === "cidade") session.lastSafeMapId = map.id;
    if (map?.tipo === "zona_combate") session.lastCommonMapId = map.id;
    db.prepare(`
      UPDATE characters SET map_id = ?, last_safe_map_id = ?, last_common_map_id = ?,
        x = ?, y = ?, disconnected_at = ?, updated_at = ? WHERE id = ?
    `).run(
      player.mapId,
      session.lastSafeMapId,
      session.lastCommonMapId,
      player.x,
      player.y,
      disconnectedAt,
      Date.now(),
      session.characterId,
    );
  }

  onLeave(client) {
    this.saveCharacter(client.sessionId, Date.now());
    const session = this.characterSessions.get(client.sessionId);
    if (session && this.activeAccounts.get(session.accountId) === client.sessionId) {
      this.activeAccounts.delete(session.accountId);
    }
    this.characterSessions.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
  }
}

const port = Number(process.env.PORT || 2567);

const transport = new WebSocketTransport();
const app = transport.getExpressApp();
app.use((request, response, next) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (request.method === "OPTIONS") {
    response.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json({ limit: "16kb" }));

app.post("/api/register", (request, response) => {
  const username = normalizeUsername(request.body?.username);
  const password = request.body?.password;
  if (!/^[a-z0-9_]{3,16}$/.test(username)) {
    return apiError(response, 400, "Usuário: 3 a 16 letras minúsculas, números ou underscore.");
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 72) {
    return apiError(response, 400, "A senha deve ter de 8 a 72 caracteres.");
  }
  if (db.prepare("SELECT id FROM accounts WHERE username = ?").get(username)) {
    return apiError(response, 409, "Este usuário já existe.");
  }

  const salt = randomBytes(16).toString("hex");
  const passwordHash = scryptSync(password, salt, 64).toString("hex");
  try {
    const accountId = randomUUID();
    db.prepare("INSERT INTO accounts (id, username, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(accountId, username, passwordHash, salt, Date.now());
    response.status(201).json({ token: createSession(accountId), username });
  } catch {
    apiError(response, 409, "Não foi possível criar esta conta.");
  }
});

app.post("/api/login", (request, response) => {
  const username = normalizeUsername(request.body?.username);
  const password = request.body?.password;
  const account = db.prepare("SELECT * FROM accounts WHERE username = ?").get(username);
  if (!account || typeof password !== "string") {
    return apiError(response, 401, "Usuário ou senha inválidos.");
  }

  const candidate = scryptSync(password, account.password_salt, 64);
  const expected = Buffer.from(account.password_hash, "hex");
  if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
    return apiError(response, 401, "Usuário ou senha inválidos.");
  }
  response.json({ token: createSession(account.id), username: account.username });
});

app.post("/api/logout", requireAuth, (request, response) => {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(request.tokenHash);
  response.json({ ok: true });
});

app.get("/api/characters", requireAuth, (request, response) => {
  const characters = db.prepare("SELECT * FROM characters WHERE account_id = ? ORDER BY created_at")
    .all(request.account.id)
    .map(publicCharacter);
  response.json({ username: request.account.username, characters });
});

app.post("/api/characters", requireAuth, (request, response) => {
  const name = request.body?.name;
  if (!validCharacterName(name)) {
    return apiError(response, 400, "Nome inválido. Use 3 a 16 caracteres válidos, sem espaços nas extremidades.");
  }
  if (db.prepare("SELECT id FROM characters WHERE name_normalized = ?").get(name.toLocaleLowerCase("pt-BR"))) {
    return apiError(response, 409, "Este nome de personagem já existe.");
  }

  try {
    const character = createCharacter(request.account.id, name, normalizeAppearance(request.body?.appearance));
    response.status(201).json({ character: publicCharacter(character) });
  } catch (error) {
    if (error.message === "LIMIT") return apiError(response, 409, "Limite de 3 personagens por conta.");
    apiError(response, 409, "Não foi possível criar este personagem.");
  }
});

const gameServer = new Server({ transport });
gameServer.define("mundo", WorldRoom);
await gameServer.listen(port);
console.log(`Servidor Colyseus rodando em ws://localhost:${port}`);
