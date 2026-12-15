import { WebSocketTransport } from "@colyseus/ws-transport";
import { Server } from "colyseus";

const port = Number(process.env.PORT || 2567);

const gameServer = new Server({
  transport: new WebSocketTransport(),
});

await gameServer.listen(port);
console.log(`Servidor Colyseus rodando em ws://localhost:${port}`);
