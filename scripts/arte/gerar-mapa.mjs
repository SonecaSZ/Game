import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CAMINHOS,
  RAIZ,
  carregarMapa,
  carregarPaleta,
  executarImagem,
  lerJson,
  obterArgumentos,
  tamanhoFinal,
  tamanhoTrabalho,
} from "./mapa-comum.mjs";

const API = "http://127.0.0.1:7860";
const PASTA_REFERENCIAS = path.join(RAIZ, "Ideias mapas");
const args = obterArgumentos();
const mapa = carregarMapa(args.id);
const quantidade = Number(args.quantidade ?? 4);
const seed = args.seed === undefined ? -1 : Number(args.seed);
if (!Number.isInteger(quantidade) || quantidade < 1) throw new Error("--quantidade deve ser inteiro positivo.");
if (!Number.isInteger(seed)) throw new Error("--seed deve ser inteiro.");

const presets = lerJson(CAMINHOS.presets);
const preset = presets.tipos.mapa;
const checkpoint = presets.checkpoint;
const promptBioma = lerJson(CAMINHOS.prompts)[mapa.id];
if (!checkpoint) throw new Error("Defina scripts/arte/presets.json: checkpoint.");
if (!promptBioma) throw new Error(`Prompt de bioma ausente para ${mapa.id}.`);

function selecionarReferencias(id) {
  const referenciasPorMapa = {
    vilarejo_raiz_serena: "mapa grande.jpg",
    cruzamento_ventania: "construções 1.jpg",
    oasis_esmeralda: "construções 1.jpg",
    minas_de_lapis: "construções 2.jpg",
    catacumbas_esquecidas: "construções 2.jpg",
    cidade_baixa_de_luminor: "construções 3.jpg",
    fortaleza_do_trovao: "construções 2.jpg",
    bastiao_celeste: "construções 2.jpg",
  };
  const arquivo = referenciasPorMapa[id] ?? "ornamentos.jpg";
  return [{
    arquivo,
    module: arquivo === "mapa grande.jpg" ? "reference_only" : "reference_adain",
    weight: arquivo === "mapa grande.jpg" ? 0.65 : 0.35,
  }];
}

let modelos;
try {
  const resposta = await fetch(`${API}/sdapi/v1/sd-models`, { signal: AbortSignal.timeout(10000) });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  modelos = await resposta.json();
} catch (erro) {
  throw new Error(`API do Forge indisponível (${erro.message}). Reinicie o Forge Neo com --api e tente novamente.`);
}
const checkpointDisponivel = modelos.some((modelo) =>
  modelo.title?.includes(checkpoint) || modelo.filename?.endsWith(checkpoint)
);
if (!checkpointDisponivel) throw new Error(`Checkpoint não encontrado no Forge: ${checkpoint}`);

const trabalho = tamanhoTrabalho(mapa);
const final = tamanhoFinal(mapa);
const pasta = path.join(RAIZ, "arte-gerada", "mapas", mapa.id);
const rascunhos = path.join(pasta, "rascunhos");
await mkdir(rascunhos, { recursive: true });
const guia = path.join(pasta, "guia.png");
executarImagem("guia", { mapa, ...trabalho, destino: guia });
const imagemGuia = (await readFile(guia)).toString("base64");
const referencias = selecionarReferencias(mapa.id);
const referenciasControlNet = await Promise.all(referencias.map(async (referencia) => ({
  enabled: true,
  input_image: (await readFile(path.join(PASTA_REFERENCIAS, referencia.arquivo))).toString("base64"),
  module: referencia.module,
  model: "None",
  weight: referencia.weight,
  resize_mode: "Crop and Resize",
  guidance_start: 0,
  guidance_end: 1,
  control_mode: "Balanced",
  pixel_perfect: false,
})));
const parametros = {
  init_images: [imagemGuia],
  prompt: `${preset.prompt_base}, ${promptBioma}`,
  negative_prompt: preset.negative_prompt,
  sampler_name: preset.sampler_name,
  scheduler: preset.scheduler,
  steps: preset.steps,
  cfg_scale: preset.cfg_scale,
  denoising_strength: preset.denoising_strength,
  seed,
  n_iter: quantidade,
  width: trabalho.width,
  height: trabalho.height,
  override_settings: { sd_model_checkpoint: checkpoint },
  alwayson_scripts: {
    controlnet: {
      args: referenciasControlNet,
    },
  },
};

console.log(`Gerando ${quantidade} variações de ${mapa.id} em ${trabalho.width}x${trabalho.height}...`);
console.log(`Referências: ${referencias.map((item) => item.arquivo).join(", ")}`);
const resposta = await fetch(`${API}/sdapi/v1/img2img`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(parametros),
});
const corpo = await resposta.text();
if (!resposta.ok) throw new Error(`img2img respondeu HTTP ${resposta.status}: ${corpo.slice(0, 1000)}`);
const resultado = JSON.parse(corpo);
if (!Array.isArray(resultado.images) || resultado.images.length < quantidade) {
  throw new Error(`O Forge retornou ${resultado.images?.length ?? 0} imagens; esperadas ao menos: ${quantidade}.`);
}
const imagensGeradas = resultado.images.slice(0, quantidade);

let info = {};
try {
  info = JSON.parse(resultado.info || "{}");
} catch {
  info = {};
}
const sementesInfo = info.all_seeds ?? info.infotexts?.map((texto) => Number(texto.match(/Seed: (\d+)/)?.[1]));
const paleta = carregarPaleta();
const bloco = Number(preset.bloco);
const variacoes = [];
for (let indice = 0; indice < imagensGeradas.length; indice += 1) {
  const numero = indice + 1;
  const rascunho = path.join(rascunhos, `variacao-${numero}.png`);
  const arquivo = path.join(pasta, `variacao-${numero}.png`);
  const conferencia = path.join(pasta, `conferencia-${numero}.png`);
  const base64 = imagensGeradas[indice].replace(/^data:image\/\w+;base64,/, "");
  await writeFile(rascunho, Buffer.from(base64, "base64"));
  const imagemFinal = executarImagem("finalizar", {
    mapa,
    origem: rascunho,
    destino: arquivo,
    conferencia,
    diretorio_lpc: path.join(pasta, ".sem-sprites"),
    paleta,
    bloco,
  });
  const semente = sementesInfo?.[indice] ?? (seed < 0 ? null : seed + indice);
  variacoes.push({
    variacao: numero,
    arquivo: path.relative(RAIZ, arquivo).replaceAll("\\", "/"),
    rascunho: path.relative(RAIZ, rascunho).replaceAll("\\", "/"),
    conferencia: path.relative(RAIZ, conferencia).replaceAll("\\", "/"),
    tamanho: [imagemFinal.width, imagemFinal.height],
    seed: semente ?? null,
  });
  console.log(variacoes[indice].arquivo);
}

const manifesto = {
  tipo: "mapa",
  id: mapa.id,
  checkpoint,
  tile: 32,
  bloco,
  paleta: 32,
  tamanho_final: final,
  tamanho_trabalho: trabalho,
  parametros: Object.fromEntries(Object.entries(parametros).filter(([chave]) =>
    chave !== "init_images" && chave !== "alwayson_scripts"
  )),
  referencias,
  guia: path.relative(RAIZ, guia).replaceAll("\\", "/"),
  variacoes,
};
const manifestoPath = path.join(pasta, "parametros.json");
await writeFile(manifestoPath, `${JSON.stringify(manifesto, null, 2)}\n`, "utf8");
console.log(path.relative(RAIZ, manifestoPath).replaceAll("\\", "/"));
