import { Client } from "@colyseus/sdk";
import mapasData from "../../data/mapas.json";
import personagemData from "../../data/personagem.json";
import npcsData from "../../data/npcs.json";
import { createHud } from "./hud.js";
import "./style.css";
import "./tema.css";
import "./hud.css";
import "./hud-ui.js";

const GAME_WIDTH = 960;
const GAME_HEIGHT = 640;
const TILE = 32;
const PLAYER_SPEED = 190;
const PORTAL_SIZE = 32;
const TRAINING_POSITION = { x: 640, y: 560 };
const CAMERA_ZOOM = window.innerWidth < 900 ? 2 : 1;
const SPRITE_SCALE = 0.8;
const NAV_INSET = 12;
const CLICK_ARRIVE_RADIUS = 4;
const CLICK_STUCK_MS = 900;
const NPC_APPROACH = {
  radii: [1, 2],
  rangePixels: TILE * 1.95,
  requireLineOfSight: false,
};
const MONSTER_APPROACH = {
  radii: [1, 0],
  rangePixels: TILE * 1.04,
  requireLineOfSight: true,
};
const maps = mapasData.mapas;
const mapsById = new Map(maps.map((map) => [map.id, map]));
let currentMapId = maps[0].id;
let playerLevel = 1;
const hintElement = document.querySelector("#interaction-hint");
const mapNameElement = document.querySelector("#map-name");
const mapTypeElement = document.querySelector("#map-type");
const mapWarningElement = document.querySelector("#map-warning");
const gameElement = document.querySelector("#game");
const connectionStatusElement = document.querySelector("#connection-status");
const chatMessagesElement = document.querySelector("#chat-messages");
const chatFormElement = document.querySelector("#chat-form");
const chatInputElement = document.querySelector("#chat-input");
const characterNameElement = document.querySelector("#character-name");
const authScreenElement = document.querySelector("#auth-screen");
const appShellElement = document.querySelector(".app-shell");
const loginPanelElement = document.querySelector("#login-panel");
const characterPanelElement = document.querySelector("#character-panel");
const loginFormElement = document.querySelector("#login-form");
const registerButtonElement = document.querySelector("#register-button");
const logoutButtonElement = document.querySelector("#logout-button");
const characterListElement = document.querySelector("#character-list");
const characterFormElement = document.querySelector("#character-form");
const characterNameInputElement = document.querySelector("#character-name-input");
const appearanceFieldsElement = document.querySelector("#appearance-fields");
const authMessageElement = document.querySelector("#auth-message");
const serverProtocol = window.location.protocol === "https:" ? "wss" : "ws";
const serverUrl = import.meta.env.VITE_SERVER_URL || `${serverProtocol}://${window.location.hostname}:2567`;
const apiBaseUrl = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:2567/api`;
const colyseusClient = new Client(serverUrl);
let authToken = window.localStorage.getItem("ecos.session") ?? "";
let phaserGame = null;
let room = null;
let worldScene = null;
let Phaser = null;
let shouldApplyServerSpawn = false;
let ownPlayerState = null;
const worldDrops = new Map();
const hud = createHud((type, data) => {
  if (room) room.send(type, data);
});

function drawTree(graphics, x, y, scale = 1) {
  graphics.fillStyle(0x17362d, 0.25);
  graphics.fillEllipse(x + 5 * scale, y + 19 * scale, 50 * scale, 18 * scale);
  graphics.fillStyle(0x6b4930);
  graphics.fillRect(x - 5 * scale, y - 2 * scale, 10 * scale, 28 * scale);
  graphics.fillStyle(0x1e4b3b);
  graphics.fillCircle(x - 12 * scale, y - 15 * scale, 19 * scale);
  graphics.fillStyle(0x276149);
  graphics.fillCircle(x + 11 * scale, y - 19 * scale, 22 * scale);
  graphics.fillStyle(0x347658);
  graphics.fillCircle(x - 1 * scale, y - 34 * scale, 23 * scale);
  graphics.fillStyle(0x5a9565, 0.65);
  graphics.fillCircle(x - 8 * scale, y - 42 * scale, 9 * scale);
}

function drawHouse(graphics, x, y, width = 170, height = 115) {
  graphics.fillStyle(0x132d28, 0.3);
  graphics.fillEllipse(x + width / 2 + 8, y + height + 10, width + 35, 28);
  graphics.fillStyle(0xd1b47d);
  graphics.fillRect(x, y + 35, width, height - 35);
  graphics.fillStyle(0x8a543f);
  graphics.fillTriangle(x - 18, y + 40, x + width / 2, y - 22, x + width + 18, y + 40);
  graphics.fillStyle(0xa7654b);
  graphics.fillTriangle(x + 4, y + 33, x + width / 2, y - 10, x + width - 4, y + 33);
  graphics.fillStyle(0x543c30);
  graphics.fillRect(x + width / 2 - 17, y + height - 45, 34, 45);
  graphics.fillStyle(0x89c9bd);
  graphics.fillRect(x + 20, y + 57, 28, 25);
  graphics.fillRect(x + width - 48, y + 57, 28, 25);
  graphics.fillStyle(0xe7d899);
  graphics.fillRect(x + 32, y + 57, 3, 25);
  graphics.fillRect(x + width - 36, y + 57, 3, 25);
}

function addObstacle(scene, x, y, width, height) {
  const zone = scene.add.zone(x + width / 2, y + height / 2, width, height);
  scene.physics.add.existing(zone, true);
  scene.obstacles.add(zone);
}

function createPlayerTexture(scene) {
  if (scene.textures.exists("ressonante-player")) return;

  const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
  graphics.fillStyle(0x0a1a18, 0.35);
  graphics.fillEllipse(16, 36, 29, 8);
  graphics.fillStyle(0x294b60);
  graphics.fillRoundedRect(6, 14, 20, 21, 6);
  graphics.fillStyle(0x477f91);
  graphics.fillRoundedRect(8, 15, 16, 17, 5);
  graphics.fillStyle(0xe3b991);
  graphics.fillCircle(16, 10, 7);
  graphics.fillStyle(0x443a35);
  graphics.fillStyle(0x443a35);
  graphics.fillRect(9, 4, 14, 5);
  graphics.fillStyle(0xcfe9df);
  graphics.fillCircle(13, 10, 1);
  graphics.fillCircle(19, 10, 1);
  graphics.fillStyle(0x8ff3d7);
  graphics.fillTriangle(25, 18, 30, 24, 25, 31);
  graphics.fillStyle(0x3c8f89);
  graphics.fillTriangle(25, 21, 28, 24, 25, 28);
  graphics.generateTexture("ressonante-player", 32, 40);
  graphics.destroy();
}

function createGameplayTexture(scene, key, kind) {
  if (scene.textures.exists(key)) return;
  const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
  if (kind === "drop") {
    graphics.fillStyle(0xf2d16b, 1);
    graphics.fillTriangle(12, 0, 24, 12, 12, 24);
    graphics.fillTriangle(12, 0, 0, 12, 12, 24);
    graphics.generateTexture(key, 24, 24);
  } else if (kind === "training") {
    graphics.fillStyle(0x92f5dc, 0.35);
    graphics.fillCircle(20, 20, 19);
    graphics.fillStyle(0x92f5dc, 0.9);
    graphics.fillTriangle(20, 1, 36, 20, 20, 39);
    graphics.fillTriangle(20, 1, 4, 20, 20, 39);
    graphics.generateTexture(key, 40, 40);
  } else {
    graphics.fillStyle(0x0a1a18, 0.35);
    graphics.fillEllipse(18, 33, 32, 8);
    graphics.fillStyle(0x9b635c, 1);
    graphics.fillCircle(18, 17, 15);
    graphics.fillStyle(0xd9b26f, 1);
    graphics.fillTriangle(6, 9, 10, 0, 14, 8);
    graphics.fillTriangle(22, 8, 27, 0, 30, 10);
    graphics.fillStyle(0xf3e6c8, 1);
    graphics.fillCircle(12, 15, 2);
    graphics.fillCircle(24, 15, 2);
    graphics.generateTexture(key, 36, 36);
  }
  graphics.destroy();
}

function getAppearanceTint(serialized) {
  const tints = {
    turquesa: 0xb0f4df,
    violeta: 0xd2b5ff,
    dourado: 0xffe0a3,
  };
  try {
    const appearance = typeof serialized === "string" ? JSON.parse(serialized) : serialized;
    return tints[appearance?.cor_do_ressonador] ?? 0xffffff;
  } catch {
    return 0xffffff;
  }
}

function createWorldSceneClass() {
  return class WorldScene extends Phaser.Scene {
  constructor() {
    super("WorldScene");
  }

  init({ mapId = currentMapId } = {}) {
    this.mapData = mapsById.get(mapId);
    if (!this.mapData) throw new Error(`Mapa desconhecido: ${mapId}`);
  }

  preload() {
    const key = `mapa-fundo-${this.mapData.id}`;
    if (!this.textures.exists(key)) {
      this.load.image(key, `/assets/mapas/${this.mapData.id}.png`);
    }
  }

  create({ mapId = currentMapId, spawn = null } = {}) {
    this.mapData = mapsById.get(mapId);
    if (!this.mapData) throw new Error(`Mapa desconhecido: ${mapId}`);

    currentMapId = this.mapData.id;
    worldScene = this;
    this.worldWidth = this.mapData.tamanho.largura * TILE;
    this.worldHeight = this.mapData.tamanho.altura * TILE;
    this.remotePlayers = new Map();
    this.monsters = new Map();
    this.gatheringNodes = new Map();
    this.dropObjects = new Map();
    this.lastMovementAt = 0;
    this.transitioning = false;
    this.portalEnabledAt = this.time.now + 250;
    this.clickMove = null;
    this.destinationMarker = null;
    this.destinationMarkerTween = null;

    this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.obstacles = this.physics.add.staticGroup();
    this.portals = this.physics.add.staticGroup();
    this.drawTerrain();
    this.drawObstacles();
    this.buildNavigationGrid();
    this.hasTraining = this.mapData.id === maps[0].id;
    if (this.hasTraining) this.drawTrainingCircle();

    createPlayerTexture(this);
    this.drawNpcs();
    const start = spawn ?? {
      x: this.mapData.tamanho.largura / 2 - 0.5,
      y: this.mapData.tamanho.altura / 2 - 0.5,
    };
    this.player = this.physics.add.sprite(
      (start.x + 0.5) * TILE,
      (start.y + 0.5) * TILE,
      "ressonante-player",
    );
    this.player.setScale(SPRITE_SCALE);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(20);
    this.player.body.setSize(19, 17);
    this.player.body.setOffset(6, 20);
    this.physics.add.collider(this.player, this.obstacles);
    this.createPortals();

    this.playerName = this.add
      .text(this.player.x, this.player.y - 31 * SPRITE_SCALE, "Você", {
        color: "#eefbe9",
        backgroundColor: "#142d28cc",
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "11px",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(21);
    this.syncRemotePlayers(room?.state?.players);
    this.syncMonsters(room?.state?.monsters);
    this.syncGatheringNodes(room?.state?.gatheringNodes);
    this.syncDrops();

    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.09, 0.09);
    this.cameras.main.setDeadzone(150, 110);
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(180, 0, 0, 0);
    this.applyCameraBounds();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.keys = this.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,E");
    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.W,
      Phaser.Input.Keyboard.KeyCodes.A,
      Phaser.Input.Keyboard.KeyCodes.S,
      Phaser.Input.Keyboard.KeyCodes.D,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT,
      Phaser.Input.Keyboard.KeyCodes.E,
      Phaser.Input.Keyboard.KeyCodes.SPACE,
    ]);

    this.messageUntil = 0;
    this.currentHint = "";
    this.updateHud();
    this.input.on("pointerdown", this.handlePointerDown, this);
    this.onGameBlur = () => this.player.setVelocity(0, 0);
    this.game.events.on(Phaser.Core.Events.BLUR, this.onGameBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.onGameBlur);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.input.off("pointerdown", this.handlePointerDown, this);
      this.clickMove = null;
      this.destinationMarker = null;
      this.destinationMarkerTween = null;
      if (worldScene === this) worldScene = null;
    });
  }

  drawNpcs() {
    for (const placement of this.mapData.npcs ?? []) {
      const npc = npcsData.npcs.find((candidate) => candidate.id === placement.id);
      if (!npc) continue;
      const x = (placement.x + 0.5) * TILE;
      const y = (placement.y + 0.5) * TILE;
      const sprite = this.add.sprite(x, y, "ressonante-player")
        .setScale(SPRITE_SCALE)
        .setTint(0xd9c58a)
        .setDepth(17)
        .setInteractive({ useHandCursor: true });
      this.add.text(x, y - 30 * SPRITE_SCALE, npc.nome, {
        color: "#fff0b5",
        backgroundColor: "#302818cc",
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "9px",
        padding: { x: 4, y: 2 },
      }).setOrigin(0.5).setDepth(21);
      sprite.on("pointerdown", (pointer, localX, localY, event) => {
        event?.stopPropagation?.();
        this.walkToNpc(npc, x, y);
      });
    }
  }

  drawTerrain() {
    const backgroundKey = `mapa-fundo-${this.mapData.id}`;
    if (this.textures.exists(backgroundKey)) {
      this.add.image(0, 0, backgroundKey).setOrigin(0).setDepth(0);
      return;
    }

    const ground = this.add.graphics().setDepth(0);
    const base = Phaser.Display.Color.HexStringToColor(this.mapData.chao.cor);

    for (let tileY = 0; tileY < this.mapData.tamanho.altura; tileY += 1) {
      for (let tileX = 0; tileX < this.mapData.tamanho.largura; tileX += 1) {
        const shade = ((tileX * 13 + tileY * 7) % 5 - 2) * 3;
        const color = Phaser.Display.Color.GetColor(
          Phaser.Math.Clamp(base.red + shade, 0, 255),
          Phaser.Math.Clamp(base.green + shade, 0, 255),
          Phaser.Math.Clamp(base.blue + shade, 0, 255),
        );
        ground.fillStyle(color);
        ground.fillRect(tileX * TILE, tileY * TILE, TILE, TILE);
      }
    }

    const pathColor = Phaser.Display.Color.GetColor(
      Math.min(base.red + 55, 255),
      Math.min(base.green + 45, 255),
      Math.min(base.blue + 35, 255),
    );
    const centerX = this.worldWidth / 2;
    const centerY = this.worldHeight / 2;
    ground.fillStyle(pathColor, 0.32);
    for (const connection of this.mapData.conexoes) {
      if (connection.borda === "norte") {
        ground.fillRect(centerX - TILE * 2.5, 0, TILE * 5, centerY);
      } else if (connection.borda === "sul") {
        ground.fillRect(centerX - TILE * 2.5, centerY, TILE * 5, centerY);
      } else if (connection.borda === "oeste") {
        ground.fillRect(0, centerY - TILE * 2.5, centerX, TILE * 5);
      } else if (connection.borda === "leste") {
        ground.fillRect(centerX, centerY - TILE * 2.5, centerX, TILE * 5);
      }
    }
  }

  drawObstacles() {
    const scenery = this.add.graphics().setDepth(2);

    for (const obstacle of this.mapData.obstaculos) {
      const x = obstacle.x * TILE;
      const y = obstacle.y * TILE;
      const width = obstacle.largura * TILE;
      const height = obstacle.altura * TILE;

      if (obstacle.tipo === "arvore") {
        drawTree(scenery, x + width / 2, y + height - 8, Math.max(width, height) / 48);
      } else if (obstacle.tipo === "casa") {
        drawHouse(scenery, x, y, width, height);
      } else if (obstacle.tipo === "agua") {
        scenery.fillStyle(0x234d50);
        scenery.fillEllipse(x + width / 2, y + height / 2, width, height);
        scenery.fillStyle(0x4b8f87, 0.7);
        scenery.fillEllipse(x + width / 2, y + height / 2 - 5, width - 12, height - 12);
      } else if (obstacle.tipo === "cristal") {
        scenery.fillStyle(0x83c7d8, 0.85);
        scenery.fillTriangle(x, y + height, x + width / 2, y, x + width, y + height);
        scenery.fillStyle(0xd1f4e8, 0.65);
        scenery.fillTriangle(x + width / 2, y, x + width / 2, y + height, x + width, y + height);
      } else if (obstacle.tipo === "tenda") {
        scenery.fillStyle(0x9e684c);
        scenery.fillTriangle(x, y + height, x + width / 2, y, x + width, y + height);
        scenery.fillStyle(0x503d35);
        scenery.fillTriangle(x + width * 0.4, y + height, x + width / 2, y + height * 0.45, x + width * 0.6, y + height);
      } else if (obstacle.tipo === "fungo") {
        scenery.fillStyle(0xb7a98a);
        scenery.fillRect(x + width * 0.4, y + height * 0.4, width * 0.2, height * 0.6);
        scenery.fillStyle(0x76567f);
        scenery.fillEllipse(x + width / 2, y + height * 0.4, width, height * 0.75);
      } else {
        scenery.fillStyle(obstacle.tipo === "ruina" ? 0x858b78 : 0x686d6b);
        scenery.fillRoundedRect(x, y, width, height, 8);
        scenery.fillStyle(0xa7ad96, 0.35);
        scenery.fillRoundedRect(x + 5, y + 5, width - 10, Math.max(height * 0.25, 5), 5);
      }

      addObstacle(this, x, y, width, height);
    }
  }

  applyCameraBounds() {
    const camera = this.cameras.main;
    camera.setZoom(CAMERA_ZOOM);
    const viewWidth = camera.width / CAMERA_ZOOM;
    const viewHeight = camera.height / CAMERA_ZOOM;
    const padX = Math.max(0, (viewWidth - this.worldWidth) / 2);
    const padY = Math.max(0, (viewHeight - this.worldHeight) / 2);
    camera.setBounds(-padX, -padY, this.worldWidth + padX * 2, this.worldHeight + padY * 2);
    camera.setDeadzone(150 / CAMERA_ZOOM, 110 / CAMERA_ZOOM);
  }

  handleResize() {
    if (!this.cameras?.main) return;
    this.applyCameraBounds();
  }

  buildNavigationGrid() {
    const width = this.mapData.tamanho.largura;
    const height = this.mapData.tamanho.altura;
    const blocked = new Uint8Array(width * height);
    for (const obstacle of this.mapData.obstaculos) {
      const startX = Math.max(0, Math.floor(obstacle.x));
      const startY = Math.max(0, Math.floor(obstacle.y));
      const endX = Math.min(width, Math.ceil(obstacle.x + obstacle.largura));
      const endY = Math.min(height, Math.ceil(obstacle.y + obstacle.altura));
      for (let ty = startY; ty < endY; ty += 1) {
        for (let tx = startX; tx < endX; tx += 1) {
          blocked[ty * width + tx] = 1;
        }
      }
    }
    this.navigation = { width, height, blocked };
  }

  isTileWalkable(tx, ty) {
    const nav = this.navigation;
    return tx >= 0 && ty >= 0 && tx < nav.width && ty < nav.height
      && nav.blocked[ty * nav.width + tx] === 0;
  }

  worldToTile(x, y) {
    const nav = this.navigation;
    return {
      tx: Phaser.Math.Clamp(Math.floor(x / TILE), 0, nav.width - 1),
      ty: Phaser.Math.Clamp(Math.floor(y / TILE), 0, nav.height - 1),
    };
  }

  tileCenter(tx, ty) {
    return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
  }

  clampPointIntoTile(x, y, tx, ty) {
    return {
      x: Phaser.Math.Clamp(x, tx * TILE + NAV_INSET, (tx + 1) * TILE - NAV_INSET),
      y: Phaser.Math.Clamp(y, ty * TILE + NAV_INSET, (ty + 1) * TILE - NAV_INSET),
    };
  }

  findNearestWalkableTile(tx, ty) {
    const nav = this.navigation;
    const startX = Phaser.Math.Clamp(tx, 0, nav.width - 1);
    const startY = Phaser.Math.Clamp(ty, 0, nav.height - 1);
    if (this.isTileWalkable(startX, startY)) return { tx: startX, ty: startY };
    const visited = new Uint8Array(nav.width * nav.height);
    const queue = [{ tx: startX, ty: startY }];
    visited[startY * nav.width + startX] = 1;
    const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head];
      for (const [dx, dy] of offsets) {
        const nx = current.tx + dx;
        const ny = current.ty + dy;
        if (nx < 0 || ny < 0 || nx >= nav.width || ny >= nav.height) continue;
        const index = ny * nav.width + nx;
        if (visited[index]) continue;
        visited[index] = 1;
        if (nav.blocked[index] === 0) return { tx: nx, ty: ny };
        queue.push({ tx: nx, ty: ny });
      }
    }
    return null;
  }

  computeReachableTiles(startTx, startTy) {
    const nav = this.navigation;
    const reachable = new Uint8Array(nav.width * nav.height);
    const startIndex = startTy * nav.width + startTx;
    const queue = [startIndex];
    reachable[startIndex] = 1;
    const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let head = 0; head < queue.length; head += 1) {
      const index = queue[head];
      const tx = index % nav.width;
      const ty = Math.floor(index / nav.width);
      for (const [dx, dy] of offsets) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!this.isTileWalkable(nx, ny)) continue;
        const nextIndex = ny * nav.width + nx;
        if (reachable[nextIndex]) continue;
        reachable[nextIndex] = 1;
        queue.push(nextIndex);
      }
    }
    return reachable;
  }

  findPath(startTx, startTy, goalTx, goalTy) {
    const nav = this.navigation;
    const { width, height } = nav;
    if (!this.isTileWalkable(goalTx, goalTy)) return null;
    const total = width * height;
    const startIndex = startTy * width + startTx;
    const goalIndex = goalTy * width + goalTx;
    if (startIndex === goalIndex) return [];
    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const heap = [];
    const push = (index) => {
      heap.push(index);
      let position = heap.length - 1;
      while (position > 0) {
        const parent = (position - 1) >> 1;
        if (fScore[heap[parent]] <= fScore[heap[position]]) break;
        [heap[parent], heap[position]] = [heap[position], heap[parent]];
        position = parent;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let position = 0;
        for (;;) {
          const left = position * 2 + 1;
          const right = left + 1;
          let smallest = position;
          if (left < heap.length && fScore[heap[left]] < fScore[heap[smallest]]) smallest = left;
          if (right < heap.length && fScore[heap[right]] < fScore[heap[smallest]]) smallest = right;
          if (smallest === position) break;
          [heap[smallest], heap[position]] = [heap[position], heap[smallest]];
          position = smallest;
        }
      }
      return top;
    };
    const heuristic = (index) => {
      const tx = index % width;
      const ty = Math.floor(index / width);
      return Math.abs(tx - goalTx) + Math.abs(ty - goalTy);
    };
    gScore[startIndex] = 0;
    fScore[startIndex] = heuristic(startIndex);
    push(startIndex);
    const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (heap.length > 0) {
      const current = pop();
      if (closed[current]) continue;
      if (current === goalIndex) {
        const path = [];
        let cursor = current;
        while (cursor !== -1 && cursor !== startIndex) {
          path.push({ tx: cursor % width, ty: Math.floor(cursor / width) });
          cursor = cameFrom[cursor];
        }
        path.reverse();
        return path;
      }
      closed[current] = 1;
      const currentX = current % width;
      const currentY = Math.floor(current / width);
      for (const [dx, dy] of offsets) {
        const nx = currentX + dx;
        const ny = currentY + dy;
        if (!this.isTileWalkable(nx, ny)) continue;
        const nextIndex = ny * width + nx;
        if (closed[nextIndex]) continue;
        const tentative = gScore[current] + 1;
        if (tentative >= gScore[nextIndex]) continue;
        cameFrom[nextIndex] = current;
        gScore[nextIndex] = tentative;
        fScore[nextIndex] = tentative + heuristic(nextIndex);
        push(nextIndex);
      }
    }
    return null;
  }

  pathToWaypoints(pathTiles, finalPoint) {
    if (pathTiles.length === 0) return [{ x: finalPoint.x, y: finalPoint.y }];
    const waypoints = pathTiles.map(({ tx, ty }) => this.tileCenter(tx, ty));
    waypoints[waypoints.length - 1] = { x: finalPoint.x, y: finalPoint.y };
    return waypoints;
  }

  findNearestReachablePoint(worldX, worldY, startTx, startTy) {
    const nav = this.navigation;
    const reachable = this.computeReachableTiles(startTx, startTy);
    let best = null;
    let bestDistance = Infinity;
    for (let ty = 0; ty < nav.height; ty += 1) {
      for (let tx = 0; tx < nav.width; tx += 1) {
        if (!reachable[ty * nav.width + tx]) continue;
        const center = this.tileCenter(tx, ty);
        const distance = (center.x - worldX) ** 2 + (center.y - worldY) ** 2;
        if (distance >= bestDistance) continue;
        bestDistance = distance;
        best = { tx, ty, point: center };
      }
    }
    return best;
  }

  resolveClickPath(worldX, worldY) {
    const clampedX = Phaser.Math.Clamp(worldX, NAV_INSET, this.worldWidth - NAV_INSET);
    const clampedY = Phaser.Math.Clamp(worldY, NAV_INSET, this.worldHeight - NAV_INSET);
    const startTile = this.worldToTile(this.player.x, this.player.y);
    const clickedTile = this.worldToTile(clampedX, clampedY);
    let goalTx = clickedTile.tx;
    let goalTy = clickedTile.ty;
    let destination;
    if (this.isTileWalkable(goalTx, goalTy)) {
      destination = this.clampPointIntoTile(clampedX, clampedY, goalTx, goalTy);
    } else {
      const nearest = this.findNearestWalkableTile(goalTx, goalTy);
      if (!nearest) return null;
      goalTx = nearest.tx;
      goalTy = nearest.ty;
      destination = this.tileCenter(goalTx, goalTy);
    }
    let pathTiles = this.findPath(startTile.tx, startTile.ty, goalTx, goalTy);
    if (!pathTiles) {
      const fallback = this.findNearestReachablePoint(clampedX, clampedY, startTile.tx, startTile.ty);
      if (!fallback) return null;
      pathTiles = this.findPath(startTile.tx, startTile.ty, fallback.tx, fallback.ty);
      if (!pathTiles) return null;
      destination = fallback.point;
    }
    return { waypoints: this.pathToWaypoints(pathTiles, destination), destination };
  }

  hasLineOfSight(x1, y1, x2, y2) {
    const distance = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(distance / 16));
    for (let index = 1; index < steps; index += 1) {
      const ratio = index / steps;
      const x = x1 + (x2 - x1) * ratio;
      const y = y1 + (y2 - y1) * ratio;
      if (!this.isTileWalkable(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
    }
    return true;
  }

  pointInApproachTile(tx, ty, targetX, targetY, isTargetTile) {
    const left = tx * TILE + NAV_INSET;
    const right = (tx + 1) * TILE - NAV_INSET;
    const top = ty * TILE + NAV_INSET;
    const bottom = (ty + 1) * TILE - NAV_INSET;
    if (!isTargetTile) {
      return {
        x: Phaser.Math.Clamp(targetX, left, right),
        y: Phaser.Math.Clamp(targetY, top, bottom),
      };
    }
    const dx = this.player.x - targetX;
    const dy = this.player.y - targetY;
    const length = Math.hypot(dx, dy) || 1;
    const candidate = {
      x: Phaser.Math.Clamp(targetX + (dx / length) * 14, left, right),
      y: Phaser.Math.Clamp(targetY + (dy / length) * 14, top, bottom),
    };
    if (Math.hypot(candidate.x - targetX, candidate.y - targetY) >= 8) return candidate;
    return this.tileCenter(tx, ty);
  }

  findApproachPath(targetX, targetY, approach) {
    const nav = this.navigation;
    const startTile = this.worldToTile(this.player.x, this.player.y);
    const targetTile = this.worldToTile(targetX, targetY);
    const reachable = this.computeReachableTiles(startTile.tx, startTile.ty);
    let best = null;
    let bestScore = Infinity;
    for (const radius of approach.radii) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
          const tx = targetTile.tx + dx;
          const ty = targetTile.ty + dy;
          if (!this.isTileWalkable(tx, ty)) continue;
          if (!reachable[ty * nav.width + tx]) continue;
          const point = this.pointInApproachTile(
            tx,
            ty,
            targetX,
            targetY,
            tx === targetTile.tx && ty === targetTile.ty,
          );
          const range = Math.max(Math.abs(targetX - point.x), Math.abs(targetY - point.y));
          if (range > approach.rangePixels) continue;
          if (approach.requireLineOfSight && !this.hasLineOfSight(point.x, point.y, targetX, targetY)) continue;
          const score = Math.hypot(point.x - this.player.x, point.y - this.player.y);
          if (score >= bestScore) continue;
          bestScore = score;
          best = { tx, ty, point };
        }
      }
      if (best) break;
    }
    if (!best) return null;
    const pathTiles = this.findPath(startTile.tx, startTile.ty, best.tx, best.ty);
    if (!pathTiles) return null;
    return { waypoints: this.pathToWaypoints(pathTiles, best.point), destination: best.point };
  }

  isInPendingRange(pending, target) {
    const distance = Math.max(
      Math.abs(target.x - this.player.x),
      Math.abs(target.y - this.player.y),
    );
    if (distance > pending.approach.rangePixels) return false;
    if (pending.approach.requireLineOfSight
      && !this.hasLineOfSight(this.player.x, this.player.y, target.x, target.y)) return false;
    return true;
  }

  createDestinationMarker(x, y) {
    this.clearDestinationMarker();
    const marker = this.add.graphics().setPosition(x, y).setDepth(12);
    marker.fillStyle(0x0d2b26, 0.4);
    marker.fillCircle(0, 0, 9);
    marker.lineStyle(2, 0x9ff7e2, 0.95);
    marker.strokeCircle(0, 0, 8);
    marker.fillStyle(0x9ff7e2, 0.9);
    marker.fillCircle(0, 0, 2.5);
    this.destinationMarker = marker;
    this.destinationMarkerTween = this.tweens.add({
      targets: marker,
      scaleX: { from: 0.75, to: 1.2 },
      scaleY: { from: 0.75, to: 1.2 },
      alpha: { from: 0.55, to: 1 },
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  clearDestinationMarker() {
    if (this.destinationMarkerTween) {
      this.destinationMarkerTween.stop();
      this.destinationMarkerTween = null;
    }
    if (this.destinationMarker) {
      this.tweens.killTweensOf(this.destinationMarker);
      this.destinationMarker.destroy();
      this.destinationMarker = null;
    }
  }

  startClickMove(waypoints, destination, pending = null) {
    this.cancelClickMove();
    this.createDestinationMarker(destination.x, destination.y);
    this.clickMove = {
      waypoints,
      index: 0,
      destination,
      pending,
      attempts: 0,
      lastX: undefined,
      lastY: undefined,
      lastProgressAt: 0,
    };
  }

  cancelClickMove() {
    this.clickMove = null;
    this.clearDestinationMarker();
  }

  handlePointerDown(pointer) {
    if (pointer.rightButtonDown()) return;
    if (!this.player || this.transitioning || !room) return;
    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const result = this.resolveClickPath(worldPoint.x, worldPoint.y);
    if (!result) return;
    this.startClickMove(result.waypoints, result.destination);
  }

  retargetClickMove(move) {
    const pending = move.pending;
    if (!pending || !pending.isValid()) return false;
    move.attempts += 1;
    if (move.attempts > 8) return false;
    const target = pending.getPosition();
    if (!target) return false;
    const result = this.findApproachPath(target.x, target.y, pending.approach);
    if (!result) return false;
    move.waypoints = result.waypoints;
    move.index = 0;
    move.destination = result.destination;
    move.lastX = undefined;
    move.lastY = undefined;
    move.lastProgressAt = 0;
    this.createDestinationMarker(result.destination.x, result.destination.y);
    return true;
  }

  completeClickMove() {
    const move = this.clickMove;
    if (!move) return;
    if (move.pending) {
      const pending = move.pending;
      if (pending.isValid()) {
        const target = pending.getPosition();
        if (target && this.isInPendingRange(pending, target)) {
          this.cancelClickMove();
          this.triggerPendingArrival(pending);
          return;
        }
        if (this.retargetClickMove(move)) return;
      }
    }
    this.cancelClickMove();
  }

  triggerPendingArrival(pending) {
    this.flushMovement();
    pending.onArrive();
  }

  beginApproach(pending) {
    this.cancelClickMove();
    if (!this.player || this.transitioning || !room) return;
    const target = pending.getPosition();
    if (!target) return;
    if (this.isInPendingRange(pending, target)) {
      this.triggerPendingArrival(pending);
      return;
    }
    const result = this.findApproachPath(target.x, target.y, pending.approach);
    if (!result) return;
    this.startClickMove(result.waypoints, result.destination, pending);
  }

  walkToNpc(npc, x, y) {
    this.beginApproach({
      approach: NPC_APPROACH,
      isValid: () => true,
      getPosition: () => ({ x, y }),
      onArrive: () => room?.send("npcInteract", { npcId: npc.id }),
    });
  }

  walkToMonster(id) {
    this.beginApproach({
      approach: MONSTER_APPROACH,
      isValid: () => {
        const monster = this.monsters.get(id);
        return Boolean(monster && monster.sprite.active);
      },
      getPosition: () => {
        const monster = this.monsters.get(id);
        return monster ? { x: monster.sprite.x, y: monster.sprite.y } : null;
      },
      onArrive: () => {
        const monster = this.monsters.get(id);
        if (!monster) return;
        room?.send("target", { targetId: id });
        hud.setTarget(`${monster.state.name} · Nv. ${monster.state.level}`);
      },
    });
  }

  updateClickMovement(time) {
    const move = this.clickMove;
    if (!move) return false;
    if (move.pending) {
      if (!move.pending.isValid()) {
        this.cancelClickMove();
        return false;
      }
      const target = move.pending.getPosition();
      if (!target) {
        this.cancelClickMove();
        return false;
      }
      if (this.isInPendingRange(move.pending, target)) {
        const pending = move.pending;
        this.cancelClickMove();
        this.triggerPendingArrival(pending);
        return false;
      }
    }
    const step = PLAYER_SPEED * (Math.min(this.game.loop.delta, 50) / 1000);
    while (move.index < move.waypoints.length) {
      const waypoint = move.waypoints[move.index];
      const dx = waypoint.x - this.player.x;
      const dy = waypoint.y - this.player.y;
      const distance = Math.hypot(dx, dy);
      const isFinal = move.index === move.waypoints.length - 1;
      const threshold = isFinal ? CLICK_ARRIVE_RADIUS : Math.max(step, 2);
      if (distance > threshold) {
        const velocityX = (dx / distance) * PLAYER_SPEED;
        const velocityY = (dy / distance) * PLAYER_SPEED;
        this.player.setVelocity(velocityX, velocityY);
        if (Math.abs(velocityX) > 0.01) this.player.setFlipX(velocityX < 0);
        if (move.lastX === undefined) {
          move.lastX = this.player.x;
          move.lastY = this.player.y;
          move.lastProgressAt = time;
        } else if (Math.hypot(this.player.x - move.lastX, this.player.y - move.lastY) > 0.5) {
          move.lastX = this.player.x;
          move.lastY = this.player.y;
          move.lastProgressAt = time;
        } else if (time - move.lastProgressAt > CLICK_STUCK_MS) {
          this.cancelClickMove();
          return false;
        }
        return true;
      }
      move.index += 1;
    }
    this.completeClickMove();
    return false;
  }

  createPortals() {
    const graphics = this.add.graphics().setDepth(8);
    const centerX = this.worldWidth / 2;
    const centerY = this.worldHeight / 2;

    for (const connection of this.mapData.conexoes) {
      const horizontal = connection.borda === "norte" || connection.borda === "sul";
      const width = horizontal ? TILE * 5 : PORTAL_SIZE;
      const height = horizontal ? PORTAL_SIZE : TILE * 5;
      const x = connection.borda === "leste"
        ? this.worldWidth - PORTAL_SIZE
        : horizontal ? centerX - width / 2 : 0;
      const y = connection.borda === "sul"
        ? this.worldHeight - PORTAL_SIZE
        : !horizontal ? centerY - height / 2 : 0;
      const labelX = connection.borda === "leste"
        ? x - 8
        : connection.borda === "oeste" ? x + width + 8 : centerX;
      const labelY = connection.borda === "sul"
        ? y - 8
        : connection.borda === "norte" ? y + height + 8 : centerY;
      const originX = connection.borda === "leste" ? 1 : connection.borda === "oeste" ? 0 : 0.5;
      const originY = connection.borda === "sul" ? 1 : connection.borda === "norte" ? 0 : 0.5;

      graphics.fillStyle(0x75e1cf, 0.58);
      graphics.fillRect(x, y, width, height);
      graphics.lineStyle(3, 0xc5fff0, 0.9);
      graphics.strokeRect(x + 2, y + 2, width - 4, height - 4);

      const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
      this.physics.add.existing(zone, true);
      zone.setData("connection", connection);
      this.portals.add(zone);

      this.add
        .text(labelX, labelY, mapsById.get(connection.destino).nome, {
          color: "#e4fff5",
          backgroundColor: "#153b38e6",
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "12px",
          fontStyle: "bold",
          padding: { x: 7, y: 4 },
        })
        .setOrigin(originX, originY)
        .setDepth(9);
    }

    this.tweens.add({
      targets: graphics,
      alpha: { from: 0.65, to: 1 },
      duration: 800,
      yoyo: true,
      repeat: -1,
    });
    this.physics.add.overlap(this.player, this.portals, (player, zone) => {
      this.changeMap(zone.getData("connection"));
    });
  }

  syncOwnPlayer(state) {
    if (!this.player || !this.playerName) return;

    characterNameElement.textContent = state.name;
    this.playerName.setText(state.name);
    this.player.setTint(getAppearanceTint(state.appearance));
    if (!shouldApplyServerSpawn) return;

    shouldApplyServerSpawn = false;
    if (state.mapId !== this.mapData.id) {
      this.scene.restart({
        mapId: state.mapId,
        spawn: { x: state.x / TILE - 0.5, y: state.y / TILE - 0.5 },
      });
      return;
    }
    this.player.setPosition(state.x, state.y);
  }

  syncRemotePlayers(players) {
    if (!this.remotePlayers) return;

    const visible = new Set();
    if (players && room) {
      players.forEach((state, id) => {
        if (id === room.sessionId) {
          this.syncOwnPlayer(state);
          return;
        }
        if (state.mapId !== this.mapData.id) return;

        visible.add(id);
        let remote = this.remotePlayers.get(id);
        if (!remote) {
          const sprite = this.add.sprite(state.x, state.y, "ressonante-player")
            .setScale(SPRITE_SCALE)
            .setTint(getAppearanceTint(state.appearance))
            .setDepth(19);
          const label = this.add
            .text(state.x, state.y - 31 * SPRITE_SCALE, state.name, {
              color: "#f1e8ff",
              backgroundColor: "#2b2145cc",
              fontFamily: "Segoe UI, sans-serif",
              fontSize: "11px",
              padding: { x: 6, y: 3 },
            })
            .setOrigin(0.5)
            .setDepth(21);
          remote = { sprite, label, targetX: state.x, targetY: state.y };
          this.remotePlayers.set(id, remote);
        }

        remote.targetX = state.x;
        remote.targetY = state.y;
        remote.sprite.setTint(getAppearanceTint(state.appearance));
        remote.sprite.setFlipX(state.flipX);
        remote.label.setText(state.name);
      });
    }

    for (const [id, remote] of this.remotePlayers) {
      if (visible.has(id)) continue;
      remote.sprite.destroy();
      remote.label.destroy();
      this.remotePlayers.delete(id);
    }
    gameElement.dataset.remotePlayers = String(this.remotePlayers.size);
  }

  updateRemotePlayers() {
    for (const remote of this.remotePlayers.values()) {
      remote.sprite.x = Phaser.Math.Linear(remote.sprite.x, remote.targetX, 0.22);
      remote.sprite.y = Phaser.Math.Linear(remote.sprite.y, remote.targetY, 0.22);
      remote.label.setPosition(remote.sprite.x, remote.sprite.y - 31 * SPRITE_SCALE);
    }
  }

  syncMonsters(monsters) {
    if (!this.monsters) return;
    const visible = new Set();
    if (monsters && room) {
      monsters.forEach((state, id) => {
        if (state.mapId !== this.mapData.id || !state.alive) return;
        visible.add(id);
        let monster = this.monsters.get(id);
        if (!monster) {
          const training = state.speciesId === "eco_de_treino";
          const texture = training ? "training-placeholder" : "monster-placeholder";
          createGameplayTexture(this, texture, training ? "training" : "monster");
          const sprite = this.add.sprite(state.x, state.y, texture)
            .setScale(SPRITE_SCALE * (state.rank === "chefe" ? 1.65 : 1))
            .setDepth(15);
          const tint = Phaser.Display.Color.HSLToColor(((state.level * 37) % 360) / 360, 0.45, 0.72).color;
          if (!training) sprite.setTint(tint);
          const label = this.add.text(state.x, state.y - 34 * SPRITE_SCALE, `${state.name} · Nv. ${state.level}`, {
            color: "#f1e8ff",
            backgroundColor: "#241e35cc",
            fontFamily: "Segoe UI, sans-serif",
            fontSize: "9px",
            padding: { x: 4, y: 2 },
          }).setOrigin(0.5).setDepth(21);
          const hpWidth = 42 * SPRITE_SCALE;
          const hpBackground = this.add.rectangle(state.x, state.y - 23 * SPRITE_SCALE, hpWidth, 4, 0x14201d).setDepth(21);
          const hpFill = this.add.rectangle(state.x - hpWidth / 2, state.y - 23 * SPRITE_SCALE, hpWidth, 4, 0x72c68a).setOrigin(0, 0.5).setDepth(22);
          sprite.setInteractive({ useHandCursor: true });
          sprite.on("pointerdown", (pointer, localX, localY, event) => {
            event?.stopPropagation?.();
            this.walkToMonster(id);
          });
          monster = { sprite, label, hpBackground, hpFill, targetX: state.x, targetY: state.y, state };
          this.monsters.set(id, monster);
        }
        monster.state = state;
        monster.targetX = state.x;
        monster.targetY = state.y;
        monster.hpFill.width = 42 * SPRITE_SCALE * Math.max(0, state.health / state.maxHealth);
        monster.label.setColor(ownPlayerState?.targetId === id ? "#ffe49a" : state.abilityUntil > Date.now() ? "#ff9b8a" : "#f1e8ff");
        monster.label.setText(`${state.abilityUntil > Date.now() ? "! " : ""}${state.name} · Nv. ${state.level}`);
      });
    }
    for (const [id, monster] of this.monsters) {
      if (visible.has(id)) continue;
      monster.sprite.destroy();
      monster.label.destroy();
      monster.hpBackground.destroy();
      monster.hpFill.destroy();
      this.monsters.delete(id);
    }
  }

  updateMonsters() {
    for (const monster of this.monsters.values()) {
      monster.sprite.x = Phaser.Math.Linear(monster.sprite.x, monster.targetX, 0.25);
      monster.sprite.y = Phaser.Math.Linear(monster.sprite.y, monster.targetY, 0.25);
      monster.label.setPosition(monster.sprite.x, monster.sprite.y - 34 * SPRITE_SCALE);
      monster.hpBackground.setPosition(monster.sprite.x, monster.sprite.y - 23 * SPRITE_SCALE);
      monster.hpFill.setPosition(monster.sprite.x - (42 * SPRITE_SCALE) / 2, monster.sprite.y - 23 * SPRITE_SCALE);
    }
  }

  syncGatheringNodes(nodes) {
    if (!this.gatheringNodes) return;
    const visible = new Set();
    if (nodes && room) {
      nodes.forEach((state, id) => {
        if (state.mapId !== this.mapData.id || !state.available) return;
        visible.add(id);
        if (this.gatheringNodes.has(id)) return;
        createGameplayTexture(this, "drop-placeholder", "drop");
        const sprite = this.add.sprite(state.x, state.y, "drop-placeholder").setTint(0x78e7c4).setDepth(13).setInteractive({ useHandCursor: true });
        const label = this.add.text(state.x, state.y - 18, state.itemId.replaceAll("_", " "), {
          color: "#b8f5da",
          backgroundColor: "#183c32cc",
          fontFamily: "Segoe UI, sans-serif",
          fontSize: "8px",
          padding: { x: 3, y: 2 },
        }).setOrigin(0.5).setDepth(21);
        sprite.on("pointerdown", (pointer, localX, localY, event) => {
          event?.stopPropagation?.();
          room?.send("gather", { nodeId: id });
        });
        this.gatheringNodes.set(id, { sprite, label });
      });
    }
    for (const [id, node] of this.gatheringNodes) {
      if (visible.has(id)) continue;
      node.sprite.destroy();
      node.label.destroy();
      this.gatheringNodes.delete(id);
    }
  }

  syncDrops() {
    if (!this.dropObjects) return;
    const visible = new Set();
    for (const [id, drop] of worldDrops) {
      if (drop.mapId !== this.mapData.id) continue;
      visible.add(id);
      if (this.dropObjects.has(id)) continue;
      createGameplayTexture(this, "drop-placeholder", "drop");
      const sprite = this.add.sprite(drop.x, drop.y, "drop-placeholder").setDepth(14).setInteractive({ useHandCursor: true });
      const label = this.add.text(drop.x, drop.y - 18, drop.item.name, {
        color: "#fff0b5",
        backgroundColor: "#302818cc",
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "8px",
        padding: { x: 3, y: 2 },
      }).setOrigin(0.5).setDepth(21);
      sprite.on("pointerdown", (pointer, localX, localY, event) => {
        event?.stopPropagation?.();
        room?.send("collect", { dropId: id });
      });
      this.dropObjects.set(id, { sprite, label });
    }
    for (const [id, drop] of this.dropObjects) {
      if (visible.has(id)) continue;
      drop.sprite.destroy();
      drop.label.destroy();
      this.dropObjects.delete(id);
    }
  }

  showCombat(event) {
    if (event.mapId !== this.mapData.id) return;
    let x = this.player.x;
    let y = this.player.y;
    if (this.monsters.has(event.targetId)) {
      const target = this.monsters.get(event.targetId);
      x = target.sprite.x;
      y = target.sprite.y;
    } else if (this.remotePlayers.has(event.targetId)) {
      const target = this.remotePlayers.get(event.targetId);
      x = target.sprite.x;
      y = target.sprite.y;
    }
    const text = event.training ? "+10 XP" : !event.hit ? "Erro" : `${event.critical ? "Crítico " : ""}-${event.damage}`;
    const damageText = this.add.text(x, y - 30, text, {
      color: event.critical ? "#ffe07d" : event.training ? "#8ff3d7" : "#ffffff",
      fontFamily: "Segoe UI, sans-serif",
      fontSize: "13px",
      fontStyle: "bold",
      stroke: "#14201d",
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(30);
    this.tweens.add({
      targets: damageText,
      y: y - 62,
      alpha: 0,
      duration: 850,
      onComplete: () => damageText.destroy(),
    });
  }

  sendMovement(time) {
    if (!room || shouldApplyServerSpawn || time - this.lastMovementAt < 100) return;

    this.flushMovement(time);
  }

  flushMovement(time = this.time.now) {
    if (!room || shouldApplyServerSpawn || !this.player) return;
    room.send("move", {
      mapId: this.mapData.id,
      x: this.player.x,
      y: this.player.y,
      flipX: this.player.flipX,
    });
    this.lastMovementAt = time;
  }

  updateHud() {
    mapNameElement.textContent = this.mapData.nome;
    mapTypeElement.textContent = this.mapData.tipo === "cidade" ? "Área segura" : "Zona de combate";
    mapWarningElement.textContent = playerLevel < this.mapData.nivel_recomendado
      ? `Aviso: nível ${this.mapData.nivel_recomendado} recomendado; entrada liberada.`
      : "";
    gameElement.dataset.mapId = this.mapData.id;
    gameElement.setAttribute(
      "aria-label",
      `Mapa 2D de ${this.mapData.nome}. Use WASD ou as setas para mover o personagem.`,
    );
  }

  changeMap(connection) {
    if (this.transitioning || this.time.now < this.portalEnabledAt) return;

    this.transitioning = true;
    this.player.setVelocity(0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (room) room.send("travel", { destination: connection.destino });
      else {
        this.transitioning = false;
        this.cameras.main.resetFX();
      }
    });
    this.cameras.main.fadeOut(180, 0, 0, 0);
  }

  drawTrainingCircle() {
    this.trainingAura = this.add.graphics().setDepth(4);
    this.trainingAura.fillStyle(0x78e7c4, 0.1);
    this.trainingAura.fillCircle(TRAINING_POSITION.x, TRAINING_POSITION.y, 88);
    this.trainingAura.lineStyle(3, 0x8ce9c7, 0.85);
    this.trainingAura.strokeCircle(TRAINING_POSITION.x, TRAINING_POSITION.y, 66);
    this.trainingAura.lineStyle(1, 0xb8f5da, 0.65);
    this.trainingAura.strokeCircle(TRAINING_POSITION.x, TRAINING_POSITION.y, 48);
    for (let angle = 0; angle < 360; angle += 60) {
      const radians = Phaser.Math.DegToRad(angle);
      this.trainingAura.fillStyle(0xa6f2d6);
      this.trainingAura.fillCircle(
        TRAINING_POSITION.x + Math.cos(radians) * 66,
        TRAINING_POSITION.y + Math.sin(radians) * 66,
        4,
      );
    }

    this.add
      .text(640, 453, "CÍRCULO DE RESSONÂNCIA", {
        color: "#d6f8df",
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        backgroundColor: "#183c32cc",
        padding: { x: 8, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(6);
    this.add
      .text(640, 477, "Eco de treino · não letal", {
        color: "#a8d8c0",
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "10px",
        backgroundColor: "#183c32aa",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.tweens.add({
      targets: this.trainingAura,
      alpha: { from: 0.65, to: 1 },
      duration: 1300,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  update(time) {
    if (!this.player || !this.keys) return;
    this.updateRemotePlayers();
    this.updateMonsters();
    if (!room) {
      this.cancelClickMove();
      this.player.setVelocity(0, 0);
      return;
    }
    if (this.transitioning) {
      this.cancelClickMove();
      this.player.setVelocity(0, 0);
      return;
    }
    if (document.activeElement === chatInputElement) {
      this.cancelClickMove();
      this.player.setVelocity(0, 0);
      this.sendMovement(time);
      return;
    }

    const left = this.keys.A.isDown || this.keys.LEFT.isDown;
    const right = this.keys.D.isDown || this.keys.RIGHT.isDown;
    const up = this.keys.W.isDown || this.keys.UP.isDown;
    const down = this.keys.S.isDown || this.keys.DOWN.isDown;
    const velocity = new Phaser.Math.Vector2(Number(right) - Number(left), Number(down) - Number(up));

    if (velocity.lengthSq() > 0) {
      this.cancelClickMove();
      velocity.normalize().scale(PLAYER_SPEED);
      this.player.setVelocity(velocity.x, velocity.y);
      if (velocity.x !== 0) this.player.setFlipX(velocity.x < 0);
    } else if (!this.updateClickMovement(time)) {
      this.player.setVelocity(0, 0);
    }

    this.playerName.setPosition(this.player.x, this.player.y - 31 * SPRITE_SCALE);
    this.sendMovement(time);
    this.updateInteraction(time);
  }

  updateInteraction(time) {
    const distance = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      TRAINING_POSITION.x,
      TRAINING_POSITION.y,
    );
    const isNearTraining = this.hasTraining && distance < 115;

    if (isNearTraining && Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      if (playerLevel < 5 && room) {
        room.send("target", { targetId: "eco_de_treino" });
        room.send("toggleAutoAttack", { enabled: true });
        hud.message("Treino automático ativado.");
      }
    }

    let hint = "Toque em uma faixa de portal nas bordas para viajar.";
    if (this.hasTraining && !isNearTraining) {
      hint = playerLevel < 5 ? "Encontre o Círculo de Ressonância ou atravesse um portal." : "Atravesse um portal para iniciar uma caçada.";
    }
    if (isNearTraining) hint = playerLevel < 5 ? "Pressione E para treinar até o nível 5." : "Treino concluído. Siga para o Bosque dos Sussurros.";

    if (hint !== this.currentHint) {
      this.currentHint = hint;
      hintElement.textContent = hint;
    }
  }
  };
}

function updatePlayerCount(count = 0) {
  const online = Boolean(room);
  connectionStatusElement.textContent = online
    ? `Online · ${count} ${count === 1 ? "jogador" : "jogadores"}`
    : "Servidor desconectado";
  connectionStatusElement.parentElement.classList.toggle("online", online);
  gameElement.dataset.players = online ? String(count) : "0";
}

function addChatMessage(name, text, own = false) {
  const line = document.createElement("p");
  const author = document.createElement("strong");
  author.textContent = `${name}: `;
  line.append(author, document.createTextNode(text));
  if (own) line.classList.add("own-message");

  chatMessagesElement.append(line);
  while (chatMessagesElement.children.length > 50) {
    chatMessagesElement.firstElementChild.remove();
  }
  chatMessagesElement.scrollTop = chatMessagesElement.scrollHeight;
}

function applyServerMapChange({ mapId, x, y }) {
  currentMapId = mapId;
  if (!worldScene) return;
  if (worldScene.mapData.id === mapId) {
    worldScene.cancelClickMove();
    worldScene.player.setPosition(x, y);
    worldScene.transitioning = false;
    worldScene.cameras.main.resetFX();
    worldScene.cameras.main.fadeIn(180, 0, 0, 0);
    return;
  }
  worldScene.scene.restart({
    mapId,
    spawn: { x: x / TILE - 0.5, y: y / TILE - 0.5 },
  });
}

function rejectTransition(message) {
  hud.message(message);
  if (worldScene) {
    worldScene.transitioning = false;
    worldScene.cameras.main.resetFX();
    worldScene.cameras.main.fadeIn(180, 0, 0, 0);
  }
}

async function connectMultiplayer(character) {
  connectionStatusElement.textContent = "Conectando...";
  shouldApplyServerSpawn = true;
  try {
    const joinedRoom = await colyseusClient.joinOrCreate("mundo", {
      sessionToken: authToken,
      characterId: character.id,
    });
    room = joinedRoom;

    let announced = false;
    joinedRoom.onStateChange((state) => {
      ownPlayerState = state.players.get(joinedRoom.sessionId) ?? null;
      if (ownPlayerState) {
        playerLevel = ownPlayerState.level;
        hud.updatePlayer(ownPlayerState);
        const target = ownPlayerState.targetId ? state.monsters.get(ownPlayerState.targetId) : null;
        hud.setTarget(target ? `${target.name} · Nv. ${target.level}` : "Sem alvo");
      }
      worldScene?.syncRemotePlayers(state.players);
      worldScene?.syncMonsters(state.monsters);
      worldScene?.syncGatheringNodes(state.gatheringNodes);
      worldScene?.updateHud();
      updatePlayerCount(state.players.size);
      if (!announced && ownPlayerState) {
        announced = true;
        addChatMessage("Sistema", `Conectado como ${ownPlayerState.name}.`);
      }
    });
    joinedRoom.onMessage("chat", (message) => {
      addChatMessage(message.name, message.text, message.playerId === joinedRoom.sessionId);
    });
    joinedRoom.onMessage("mapChange", applyServerMapChange);
    joinedRoom.onMessage("positionCorrection", ({ x, y, mapId }) => {
      if (worldScene?.mapData.id === mapId) worldScene.player.setPosition(x, y);
    });
    joinedRoom.onMessage("combat", (event) => worldScene?.showCombat(event));
    joinedRoom.onMessage("travelState", (state) => hud.setTravelState(state));
    joinedRoom.onMessage("bossTelegraph", (event) => {
      if (worldScene?.mapData.id === event.mapId) hud.message(`Chefe preparando: ${event.abilityId.replaceAll("_", " ")}`);
    });
    joinedRoom.onMessage("xp", ({ amount, levels }) => {
      hud.message(`+${amount} XP${levels ? ` · ${levels} nível(is) alcançado(s)` : ""}`);
    });
    joinedRoom.onMessage("inventory", (inventory) => hud.setInventory(inventory));
    joinedRoom.onMessage("skillState", (state) => hud.setSkillState(state));
    joinedRoom.onMessage("clanState", (state) => hud.setClanState(state));
    joinedRoom.onMessage("npcState", (state) => hud.setNpcState(state));
    joinedRoom.onMessage("missionState", (state) => hud.setMissionState(state));
    joinedRoom.onMessage("professionState", (state) => hud.setProfessionState(state));
    joinedRoom.onMessage("groupState", (state) => hud.setGroupState(state));
    joinedRoom.onMessage("marketState", (state) => hud.setMarketState(state));
    joinedRoom.onMessage("mailState", (state) => hud.setMailState(state));
    joinedRoom.onMessage("dailyState", (state) => hud.setDailyState(state));
    joinedRoom.onMessage("refineResult", ({ success, refineLevel }) => hud.message(success ? `Equipamento refinado para +${refineLevel}.` : "Refino falhou; item e nível foram preservados."));
    joinedRoom.onMessage("heal", ({ amount }) => hud.message(`+${amount} de vida`));
    joinedRoom.onMessage("dropSpawn", (drop) => {
      worldDrops.set(drop.id, drop);
      worldScene?.syncDrops();
    });
    joinedRoom.onMessage("dropRemove", ({ dropId }) => {
      worldDrops.delete(dropId);
      worldScene?.syncDrops();
    });
    joinedRoom.onMessage("loot", ({ item, quantity }) => {
      hud.message(`Coletado: ${item.name} × ${quantity}`);
    });
    joinedRoom.onMessage("restReport", (report) => hud.showRest(report));
    joinedRoom.onMessage("playerDeath", () => hud.message("Você foi derrotado. Retorno ao mapa seguro em 10 segundos."));
    joinedRoom.onMessage("actionError", ({ message }) => rejectTransition(message));
    joinedRoom.onLeave(() => {
      room = null;
      updatePlayerCount();
      worldScene?.syncRemotePlayers(new Map());
      addChatMessage("Sistema", "Conexão encerrada. Reabrir o personagem para reconectar.");
      hud.message("Servidor desconectado. O progresso confirmado foi salvo.");
    });

    connectionStatusElement.textContent = "Online · sincronizando...";
  } catch (error) {
    updatePlayerCount();
    addChatMessage("Sistema", "Servidor indisponível. Tente entrar novamente em instantes.");
    console.warn("Falha ao conectar no servidor Colyseus:", error.message);
    throw error;
  }
}

chatFormElement.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = chatInputElement.value.trim();
  if (!text) return;
  if (!room) {
    addChatMessage("Sistema", "O chat precisa do servidor online.");
    return;
  }

  room.send("chat", text);
  chatInputElement.value = "";
  chatInputElement.focus();
});

chatInputElement.addEventListener("keydown", (event) => event.stopPropagation());
chatInputElement.addEventListener("keyup", (event) => event.stopPropagation());
chatInputElement.addEventListener("focus", () => worldScene?.player.setVelocity(0, 0));

gameElement.addEventListener("pointerdown", (event) => {
  event.currentTarget.focus();
});

async function createPhaserGame() {
  Phaser ??= (await import("phaser")).default;
  const WorldScene = createWorldSceneClass();
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: "#254b3d",
    scene: [WorldScene],
    physics: {
      default: "arcade",
      arcade: {
        debug: false,
      },
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      pixelArt: true,
      antialias: false,
      roundPixels: true,
    },
  });
}

function setAuthMessage(message = "") {
  authMessageElement.textContent = message;
}

async function apiRequest(path, { method = "GET", body = null } = {}) {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? "Não foi possível conectar ao servidor.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function showLogin(message = "") {
  authScreenElement.hidden = false;
  appShellElement.hidden = true;
  loginPanelElement.hidden = false;
  characterPanelElement.hidden = true;
  setAuthMessage(message);
}

function showCharacterSelection({ characters }) {
  authScreenElement.hidden = false;
  appShellElement.hidden = true;
  loginPanelElement.hidden = true;
  characterPanelElement.hidden = false;
  characterListElement.replaceChildren();
  characterFormElement.hidden = characters.length >= 3;

  if (characters.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "Crie seu primeiro Ressonante.";
    characterListElement.append(empty);
  }

  for (const character of characters) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "character-choice";
    const name = document.createElement("span");
    name.textContent = character.name;
    const details = document.createElement("small");
    details.textContent = `Nível ${character.level} · ${mapsById.get(character.mapId)?.nome ?? character.mapId}`;
    button.append(name, details);
    button.addEventListener("click", () => startGame(character));
    characterListElement.append(button);
  }
  setAuthMessage();
}

async function loadCharacters() {
  const data = await apiRequest("/characters");
  showCharacterSelection(data);
}

async function authenticate(path) {
  const username = document.querySelector("#auth-username").value.trim();
  const password = document.querySelector("#auth-password").value;
  setAuthMessage("Conectando...");
  try {
    const data = await apiRequest(path, {
      method: "POST",
      body: { username, password },
    });
    authToken = data.token;
    window.localStorage.setItem("ecos.session", authToken);
    await loadCharacters();
  } catch (error) {
    setAuthMessage(error.message);
  }
}

async function startGame(character) {
  setAuthMessage("Entrando no mundo...");
  try {
    await connectMultiplayer(character);
    authScreenElement.hidden = true;
    appShellElement.hidden = false;
    if (!phaserGame) {
      phaserGame = await createPhaserGame();
      const refreshScale = () => phaserGame?.scale?.refresh();
      window.addEventListener("resize", refreshScale);
      window.addEventListener("orientationchange", () => window.setTimeout(refreshScale, 150));
      window.visualViewport?.addEventListener("resize", refreshScale);
    }
    setAuthMessage();
  } catch (error) {
    setAuthMessage(error.message || "Não foi possível entrar com este personagem.");
  }
}

function buildAppearanceFields() {
  const labels = {
    silhueta: "Silhueta",
    tom_de_pele: "Tom de pele",
    cabelo: "Cabelo",
    roupa_inicial: "Roupa inicial",
    cor_do_ressonador: "Ressonador",
    paleta_alternativa: "Paleta alternativa",
  };
  const catalog = personagemData.personagem.aparencia.catalogo;
  for (const [key, options] of Object.entries(catalog)) {
    const label = document.createElement("label");
    label.textContent = labels[key] ?? key;
    const select = document.createElement("select");
    select.name = key;
    for (const value of options) {
      const option = document.createElement("option");
      option.value = String(value);
      option.textContent = typeof value === "boolean"
        ? value ? "Sim" : "Não"
        : value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
      select.append(option);
    }
    label.append(select);
    appearanceFieldsElement.append(label);
  }
}

loginFormElement.addEventListener("submit", (event) => {
  event.preventDefault();
  authenticate("/login");
});
registerButtonElement.addEventListener("click", () => authenticate("/register"));
characterFormElement.addEventListener("submit", async (event) => {
  event.preventDefault();
  const appearance = {};
  const catalog = personagemData.personagem.aparencia.catalogo;
  for (const select of appearanceFieldsElement.querySelectorAll("select")) {
    appearance[select.name] = typeof catalog[select.name][0] === "boolean"
      ? select.value === "true"
      : select.value;
  }

  setAuthMessage("Criando personagem...");
  try {
    const data = await apiRequest("/characters", {
      method: "POST",
      body: { name: characterNameInputElement.value.trim(), appearance },
    });
    await startGame(data.character);
  } catch (error) {
    setAuthMessage(error.message);
  }
});
logoutButtonElement.addEventListener("click", async () => {
  try {
    await apiRequest("/logout", { method: "POST" });
  } catch {
    // A sessão local é removida mesmo se o servidor estiver indisponível.
  }
  authToken = "";
  window.localStorage.removeItem("ecos.session");
  if (room) await room.leave();
  window.location.reload();
});

async function initializeAuth() {
  buildAppearanceFields();
  if (!authToken) {
    showLogin();
    return;
  }

  try {
    await loadCharacters();
  } catch (error) {
    authToken = "";
    window.localStorage.removeItem("ecos.session");
    showLogin(error.status === 401 ? "Sua sessão expirou. Entre novamente." : error.message);
  }
}

initializeAuth();
