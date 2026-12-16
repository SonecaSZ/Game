import { readFileSync } from "node:fs";
import { MapSchema, Schema, type } from "@colyseus/schema";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { Room, Server } from "colyseus";

const TILE_SIZE = 48;
const CHAT_LIMIT = 160;
const mapsData = JSON.parse(readFileSync(new URL("../../data/mapas.json", import.meta.url), "utf8"));
const mapsById = new Map(mapsData.mapas.map((map) => [map.id, map]));

class Player extends Schema {
  constructor() {
    super();
    this.name = "";
    this.mapId = "";
    this.x = 0;
    this.y = 0;
    this.flipX = false;
  }
}

type("string")(Player.prototype, "name");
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
    this.nextPlayerNumber = 1;
    this.setState(new WorldState());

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

  onJoin(client) {
    const initialMap = mapsData.mapas[0];
    const player = new Player();
    player.name = `Ressonante ${this.nextPlayerNumber}`;
    player.mapId = initialMap.id;
    player.x = initialMap.tamanho.largura * TILE_SIZE / 2;
    player.y = initialMap.tamanho.altura * TILE_SIZE / 2;
    this.nextPlayerNumber += 1;
    this.state.players.set(client.sessionId, player);
  }

  onLeave(client) {
    this.state.players.delete(client.sessionId);
  }
}

const port = Number(process.env.PORT || 2567);

const gameServer = new Server({
  transport: new WebSocketTransport(),
});

gameServer.define("mundo", WorldRoom);
await gameServer.listen(port);
console.log(`Servidor Colyseus rodando em ws://localhost:${port}`);
