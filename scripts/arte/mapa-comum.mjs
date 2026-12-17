import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const TILE = 32;
export const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
export const CAMINHOS = {
  mapas: path.join(RAIZ, "data", "mapas.json"),
  presets: path.join(RAIZ, "scripts", "arte", "presets.json"),
  prompts: path.join(RAIZ, "scripts", "arte", "mapas-prompts.json"),
  paleta: path.join(RAIZ, "docs", "arte-paleta.md"),
  registro: path.join(RAIZ, "data", "arte-gerada.json"),
};

export function lerJson(caminho) {
  return JSON.parse(readFileSync(caminho, "utf8"));
}

export function obterArgumentos() {
  const resultado = {};
  const args = process.argv.slice(2);
  for (let indice = 0; indice < args.length; indice += 2) {
    const nome = args[indice];
    if (!nome?.startsWith("--") || args[indice + 1] === undefined) {
      throw new Error(`Argumento inválido: ${nome ?? "(vazio)"}`);
    }
    resultado[nome.slice(2)] = args[indice + 1];
  }
  return resultado;
}

export function carregarMapa(id) {
  const mapa = lerJson(CAMINHOS.mapas).mapas.find((item) => item.id === id);
  if (!mapa) throw new Error(`Mapa desconhecido: ${id ?? "informe --id"}`);
  if (!mapa.tamanho || !mapa.chao || !mapa.obstaculos || !mapa.conexoes) {
    throw new Error(`Mapa sem tamanho, chão, obstáculos ou conexões: ${id}`);
  }
  return mapa;
}

export function tamanhoFinal(mapa) {
  return {
    width: mapa.tamanho.largura * TILE,
    height: mapa.tamanho.altura * TILE,
  };
}

export function tamanhoTrabalho(mapa) {
  const proporcao = mapa.tamanho.largura / mapa.tamanho.altura;
  const minimo = Math.abs(proporcao - 4 / 3) < 1e-9 ? 750000 : 800000;
  let melhor = null;

  for (let width = 512; width <= 1400; width += 8) {
    for (let height = 512; height <= 1200; height += 8) {
      const pixels = width * height;
      if (pixels < minimo || pixels > 1000000) continue;
      const erroProporcao = Math.abs(width / height - proporcao) / proporcao;
      const distanciaReferencia = ((width - 1024) / 1024) ** 2 + ((height - 768) / 768) ** 2;
      const score = erroProporcao * 100 + distanciaReferencia;
      if (!melhor || score < melhor.score) melhor = { width, height, score };
    }
  }

  if (!melhor) throw new Error(`Não foi possível dimensionar o mapa ${mapa.id}.`);
  return { width: melhor.width, height: melhor.height };
}

export function carregarPaleta() {
  if (!existsSync(CAMINHOS.paleta)) {
    throw new Error(`Paleta ausente: ${CAMINHOS.paleta}`);
  }
  const cores = readFileSync(CAMINHOS.paleta, "utf8").match(/#[0-9a-fA-F]{6}/g) ?? [];
  const paleta = [...new Set(cores.map((cor) => cor.toUpperCase()))];
  if (paleta.length !== 32) throw new Error(`A paleta deve ter 32 cores; encontradas: ${paleta.length}.`);
  return paleta;
}

export function executarImagem(acao, payload) {
  const pythonLocal = path.join(RAIZ, "scripts", "arte", ".venv", "Scripts", "python.exe");
  const python = existsSync(pythonLocal) ? pythonLocal : "python";
  const script = path.join(RAIZ, "scripts", "arte", "mapa_imagem.py");
  const resultado = spawnSync(python, [script, acao], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) {
    throw new Error((resultado.stderr || resultado.stdout || "Falha no Pillow.").trim());
  }
  return JSON.parse(resultado.stdout);
}
