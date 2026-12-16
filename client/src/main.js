import Phaser from "phaser";
import { Client } from "@colyseus/sdk";
import mapasData from "../../data/mapas.json";
import personagemData from "../../data/personagem.json";
import "./style.css";

const GAME_WIDTH = 960;
const GAME_HEIGHT = 640;
const TILE_SIZE = 48;
const PLAYER_SPEED = 190;
const PORTAL_SIZE = 32;
const TRAINING_POSITION = { x: 640, y: 560 };
const maps = mapasData.mapas;
const mapsById = new Map(maps.map((map) => [map.id, map]));
let currentMapId = maps[0].id;
const playerLevel = 1;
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
let shouldApplyServerSpawn = false;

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

class WorldScene extends Phaser.Scene {
  constructor() {
    super("WorldScene");
  }

  create({ mapId = currentMapId, spawn = null } = {}) {
    this.mapData = mapsById.get(mapId);
    if (!this.mapData) throw new Error(`Mapa desconhecido: ${mapId}`);

    currentMapId = this.mapData.id;
    worldScene = this;
    this.worldWidth = this.mapData.tamanho.largura * TILE_SIZE;
    this.worldHeight = this.mapData.tamanho.altura * TILE_SIZE;
    this.remotePlayers = new Map();
    this.lastMovementAt = 0;
    this.transitioning = false;
    this.portalEnabledAt = this.time.now + 250;

    this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.obstacles = this.physics.add.staticGroup();
    this.portals = this.physics.add.staticGroup();
    this.drawTerrain();
    this.drawObstacles();
    this.hasTraining = this.mapData.id === maps[0].id;
    if (this.hasTraining) this.drawTrainingCircle();

    createPlayerTexture(this);
    const start = spawn ?? {
      x: this.mapData.tamanho.largura / 2 - 0.5,
      y: this.mapData.tamanho.altura / 2 - 0.5,
    };
    this.player = this.physics.add.sprite(
      (start.x + 0.5) * TILE_SIZE,
      (start.y + 0.5) * TILE_SIZE,
      "ressonante-player",
    );
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(20);
    this.player.body.setSize(19, 17);
    this.player.body.setOffset(6, 20);
    this.physics.add.collider(this.player, this.obstacles);
    this.createPortals();

    this.playerName = this.add
      .text(this.player.x, this.player.y - 31, "Você", {
        color: "#eefbe9",
        backgroundColor: "#142d28cc",
        fontFamily: "Segoe UI, sans-serif",
        fontSize: "11px",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(21);
    this.syncRemotePlayers(room?.state?.players);

    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.09, 0.09);
    this.cameras.main.setDeadzone(150, 110);
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(180, 0, 0, 0);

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
    this.onGameBlur = () => this.player.setVelocity(0, 0);
    this.game.events.on(Phaser.Core.Events.BLUR, this.onGameBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.onGameBlur);
      if (worldScene === this) worldScene = null;
    });
  }

  drawTerrain() {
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
        ground.fillRect(tileX * TILE_SIZE, tileY * TILE_SIZE, TILE_SIZE, TILE_SIZE);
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
        ground.fillRect(centerX - TILE_SIZE * 2.5, 0, TILE_SIZE * 5, centerY);
      } else if (connection.borda === "sul") {
        ground.fillRect(centerX - TILE_SIZE * 2.5, centerY, TILE_SIZE * 5, centerY);
      } else if (connection.borda === "oeste") {
        ground.fillRect(0, centerY - TILE_SIZE * 2.5, centerX, TILE_SIZE * 5);
      } else if (connection.borda === "leste") {
        ground.fillRect(centerX, centerY - TILE_SIZE * 2.5, centerX, TILE_SIZE * 5);
      }
    }
  }

  drawObstacles() {
    const scenery = this.add.graphics().setDepth(2);

    for (const obstacle of this.mapData.obstaculos) {
      const x = obstacle.x * TILE_SIZE;
      const y = obstacle.y * TILE_SIZE;
      const width = obstacle.largura * TILE_SIZE;
      const height = obstacle.altura * TILE_SIZE;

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

  createPortals() {
    const graphics = this.add.graphics().setDepth(8);
    const centerX = this.worldWidth / 2;
    const centerY = this.worldHeight / 2;

    for (const connection of this.mapData.conexoes) {
      const horizontal = connection.borda === "norte" || connection.borda === "sul";
      const width = horizontal ? TILE_SIZE * 5 : PORTAL_SIZE;
      const height = horizontal ? PORTAL_SIZE : TILE_SIZE * 5;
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
        spawn: { x: state.x / TILE_SIZE - 0.5, y: state.y / TILE_SIZE - 0.5 },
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
          const sprite = this.add.sprite(state.x, state.y, "ressonante-player").setTint(getAppearanceTint(state.appearance)).setDepth(19);
          const label = this.add
            .text(state.x, state.y - 31, state.name, {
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
      remote.label.setPosition(remote.sprite.x, remote.sprite.y - 31);
    }
  }

  sendMovement(time) {
    if (!room || shouldApplyServerSpawn || time - this.lastMovementAt < 100) return;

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
      this.scene.restart({
        mapId: connection.destino,
        spawn: connection.ponto_chegada,
      });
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

    const echo = this.add.graphics().setDepth(5);
    echo.fillStyle(0x92f5dc, 0.3);
    echo.fillTriangle(640, 520, 658, 550, 640, 584);
    echo.fillTriangle(640, 520, 622, 550, 640, 584);
    echo.lineStyle(2, 0xc4ffec, 0.8);
    echo.strokeTriangle(640, 520, 658, 550, 640, 584);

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
    if (this.transitioning) {
      this.player.setVelocity(0, 0);
      return;
    }
    if (document.activeElement === chatInputElement) {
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
      velocity.normalize().scale(PLAYER_SPEED);
      this.player.setVelocity(velocity.x, velocity.y);
      if (velocity.x !== 0) this.player.setFlipX(velocity.x < 0);
    } else {
      this.player.setVelocity(0, 0);
    }

    this.playerName.setPosition(this.player.x, this.player.y - 31);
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
      this.messageUntil = time + 5000;
    }

    let hint = "Toque em uma faixa de portal nas bordas para viajar.";
    if (this.hasTraining && !isNearTraining) {
      hint = "Encontre o Círculo de Ressonância ou atravesse um portal.";
    }
    if (isNearTraining) hint = "Pressione E para conhecer o Círculo de Ressonância.";
    if (time < this.messageUntil) {
      hint = "O treino até o nível 5 será conectado ao combate em uma próxima etapa.";
    }

    if (hint !== this.currentHint) {
      this.currentHint = hint;
      hintElement.textContent = hint;
    }
  }
}

function updatePlayerCount(count = 0) {
  const online = Boolean(room);
  connectionStatusElement.textContent = online
    ? `Online · ${count} ${count === 1 ? "jogador" : "jogadores"}`
    : "Modo offline";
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
      worldScene?.syncRemotePlayers(state.players);
      updatePlayerCount(state.players.size);
      const ownPlayer = state.players.get(joinedRoom.sessionId);
      if (!announced && ownPlayer) {
        announced = true;
        addChatMessage("Sistema", `Conectado como ${ownPlayer.name}.`);
      }
    });
    joinedRoom.onMessage("chat", (message) => {
      addChatMessage(message.name, message.text, message.playerId === joinedRoom.sessionId);
    });
    joinedRoom.onLeave(() => {
      room = null;
      updatePlayerCount();
      worldScene?.syncRemotePlayers(new Map());
      addChatMessage("Sistema", "Conexão encerrada; o jogo continua offline.");
    });

    connectionStatusElement.textContent = "Online · sincronizando...";
  } catch (error) {
    updatePlayerCount();
    addChatMessage("Sistema", "Servidor indisponível; o jogo continua offline.");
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

function createPhaserGame() {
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
      mode: Phaser.Scale.FIT,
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
    if (!phaserGame) phaserGame = createPhaserGame();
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
