import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Server } from "colyseus";
import express from "express";
import { TILE_SIZE } from "./game-rules.js";
import { createBackup } from "./backup.js";
import { WorldRoom } from "./world.js";

const mapsData = JSON.parse(readFileSync(new URL("../../data/mapas.json", import.meta.url), "utf8"));
const personagemData = JSON.parse(readFileSync(new URL("../../data/personagem.json", import.meta.url), "utf8"));
const appearanceCatalog = personagemData.personagem.aparencia.catalogo;
const initialMap = mapsData.mapas[0];
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const version = process.env.APP_VERSION || "0.1.0";
const allowedOrigins = new Set((process.env.PUBLIC_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((origin) => origin.trim()).filter(Boolean));
if (process.env.NODE_ENV === "production" && (!process.env.PUBLIC_ORIGIN || (process.env.SESSION_SECRET?.length ?? 0) < 32)) {
  throw new Error("Produção exige PUBLIC_ORIGIN e SESSION_SECRET com pelo menos 32 caracteres.");
}
const backupDirectory = process.env.BACKUP_DIR || fileURLToPath(new URL("../data/backups/", import.meta.url));

const dataDirectory = new URL("../data/", import.meta.url);
mkdirSync(dataDirectory, { recursive: true });
const db = process.env.DATABASE_PATH === ":memory:"
  ? new DatabaseSync(":memory:")
  : new DatabaseSync(process.env.DATABASE_PATH || new URL("jogo.sqlite", dataDirectory));
db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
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
if (db.prepare("PRAGMA user_version").get().user_version < 1) db.exec("PRAGMA user_version = 1");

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
  return process.env.SESSION_SECRET
    ? createHmac("sha256", process.env.SESSION_SECRET).update(token).digest("hex")
    : createHash("sha256").update(token).digest("hex");
}

function createSession(accountId) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM sessions WHERE expires_at <= ? OR account_id = ?").run(now, accountId);
    db.prepare("INSERT INTO sessions (token_hash, account_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(hashToken(token), accountId, now + SESSION_DURATION_MS, now);
    db.exec("COMMIT");
    return token;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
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

const port = Number(process.env.PORT || 2567);

const transport = new WebSocketTransport({
  beforeUpgrade(request) {
    const origin = request.headers.get("origin");
    if (origin && !allowedOrigins.has(origin)) return new Response(null, { status: 403 });
  },
});
const app = transport.getExpressApp();
app.use((request, response, next) => {
  const origin = request.headers.origin;
  response.setHeader("Vary", "Origin");
  if (origin && !allowedOrigins.has(origin)) return apiError(response, 403, "Origem não permitida.");
  if (origin) response.setHeader("Access-Control-Allow-Origin", origin);
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (request.method === "OPTIONS") {
    response.sendStatus(204);
    return;
  }
  next();
});
app.use(express.json({ limit: "16kb" }));
app.get("/health", (request, response) => {
  try {
    const healthy = db.prepare("PRAGMA quick_check").get().quick_check === "ok";
    response.status(healthy ? 200 : 503).json({ status: healthy ? "ok" : "error", version });
  } catch {
    response.status(503).json({ status: "error", version });
  }
});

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
app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error?.type === "entity.parse.failed" || error instanceof SyntaxError) return apiError(response, 400, "JSON inválido.");
  return apiError(response, 500, "Não foi possível concluir a solicitação.");
});

const gameServer = new Server({ transport });
gameServer.define("mundo", WorldRoom, { db, getSessionAccount });
await gameServer.listen(port);
console.log(`Servidor Colyseus rodando em ws://localhost:${port}`);
const backupTimer = setInterval(() => {
  try {
    createBackup(db, backupDirectory);
  } catch {
    console.error(JSON.stringify({ timestamp: new Date().toISOString(), environment: process.env.NODE_ENV || "development", version, event: "backup_failed" }));
  }
}, BACKUP_INTERVAL_MS);
backupTimer.unref();
let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(backupTimer);
  await gameServer.gracefullyShutdown(false);
  db.close();
  process.exit(0);
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
