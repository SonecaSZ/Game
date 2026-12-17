import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CAMINHOS,
  RAIZ,
  carregarMapa,
  carregarPaleta,
  executarImagem,
  lerJson,
  obterArgumentos,
} from "./mapa-comum.mjs";

const args = obterArgumentos();
const mapa = carregarMapa(args.id);
const variacao = Number(args.variacao);
if (!Number.isInteger(variacao) || variacao < 1) throw new Error("Informe --variacao com um inteiro positivo.");

const presets = lerJson(CAMINHOS.presets);
const bloco = Number(presets.tipos.mapa.bloco);
if (!Number.isInteger(bloco) || bloco < 1) throw new Error("O bloco do mapa deve ser inteiro positivo.");
const pasta = path.join(RAIZ, "arte-gerada", "mapas", mapa.id);
const origem = path.join(pasta, "rascunhos", `variacao-${variacao}.png`);
if (!existsSync(origem)) throw new Error(`Rascunho ausente: ${origem}`);

const manifestoPath = path.join(pasta, "parametros.json");
const manifesto = existsSync(manifestoPath) ? lerJson(manifestoPath) : null;
const destino = path.join(RAIZ, "client", "public", "assets", "mapas", `${mapa.id}.png`);
const conferencia = path.join(pasta, "conferencia.png");
await mkdir(path.dirname(destino), { recursive: true });
const resultado = executarImagem("finalizar", {
  mapa,
  origem,
  destino,
  conferencia,
  diretorio_lpc: path.join(RAIZ, "client", "public", "assets", "lpc"),
  paleta: carregarPaleta(),
  bloco,
});

const registro = lerJson(CAMINHOS.registro);
if (!Array.isArray(registro)) throw new Error("data/arte-gerada.json deve conter uma lista.");
const relativo = (caminho) => path.relative(RAIZ, caminho).replaceAll("\\", "/");
const item = {
  tipo: "mapa",
  id: mapa.id,
  variacao,
  seed: manifesto?.variacoes.find((item) => item.variacao === variacao)?.seed ?? null,
  checkpoint: manifesto?.checkpoint ?? presets.checkpoint,
  arquivo: relativo(destino),
  origem: relativo(origem),
  conferencia: relativo(conferencia),
  conferencia_sprite: resultado.conferencia_sprite ? relativo(resultado.conferencia_sprite) : null,
  tile: 32,
  bloco,
  tamanho: [resultado.width, resultado.height],
  tamanho_nativo: [resultado.nativo_width, resultado.nativo_height],
  paleta: 32,
};
const indice = registro.findIndex((entrada) => entrada.tipo === "mapa" && entrada.id === mapa.id);
if (indice < 0) registro.push(item);
else registro[indice] = item;
await writeFile(CAMINHOS.registro, `${JSON.stringify(registro, null, 2)}\n`, "utf8");
console.log(item.arquivo);
console.log(item.conferencia);
if (item.conferencia_sprite) console.log(item.conferencia_sprite);
