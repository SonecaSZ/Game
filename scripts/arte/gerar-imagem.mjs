import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'http://127.0.0.1:7860';
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const TIPOS = ['icone', 'monstro', 'retrato', 'fundo', 'ui'];

function argumentos(argv) {
  const resultado = {};
  for (let indice = 0; indice < argv.length; indice += 1) {
    const atual = argv[indice];
    if (!atual.startsWith('--')) throw new Error(`Argumento inválido: ${atual}`);
    const igual = atual.indexOf('=');
    const nome = (igual >= 0 ? atual.slice(2, igual) : atual.slice(2));
    let valor;
    if (igual >= 0) {
      valor = atual.slice(igual + 1);
    } else {
      valor = argv[indice + 1];
      indice += 1;
    }
    if (valor === undefined || valor.startsWith('--')) throw new Error(`Falta valor para --${nome}`);
    resultado[nome] = valor;
  }
  return resultado;
}

function erroInicializacao(motivo) {
  console.error(`API/modelo indisponível em ${API}: ${motivo}`);
  console.error('Inicie o Forge Neo somente em localhost com --api (nunca --listen) e carregue um checkpoint SDXL.');
  console.error('Confirme o checkpoint em scripts/arte/presets.json, se necessário, e execute o comando novamente.');
}

async function respostaJson(caminho, opcoes = {}, limite = 15000) {
  const resposta = await fetch(`${API}${caminho}`, { ...opcoes, signal: AbortSignal.timeout(limite) });
  const texto = await resposta.text();
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${caminho}: ${texto.slice(0, 500)}`);
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error(`Resposta não é JSON em ${caminho}`);
  }
}

async function verificarApi(checkpointConfigurado) {
  try {
    const modelos = await respostaJson('/sdapi/v1/sd-models');
    if (!Array.isArray(modelos) || modelos.length === 0) throw new Error('nenhum checkpoint disponível');
    const opcoes = await respostaJson('/sdapi/v1/options');
    const carregado = opcoes.sd_model_checkpoint;
    if (!carregado) throw new Error('nenhum checkpoint carregado');
    if (checkpointConfigurado) {
      const encontrado = modelos.some((modelo) =>
        [modelo.title, modelo.model_name, modelo.filename].includes(checkpointConfigurado));
      if (!encontrado) throw new Error(`checkpoint não encontrado: ${checkpointConfigurado}`);
    }
    return { carregado, modelos };
  } catch (erro) {
    erroInicializacao(erro.message);
    return null;
  }
}

function montarPrompt(preset, tipo, prompt) {
  const base = tipo.prompt_base.includes('{prompt}')
    ? tipo.prompt_base.replaceAll('{prompt}', prompt)
    : `${tipo.prompt_base}, ${prompt}`;
  const extras = [];
  if (preset.lora_palavras_ativacao.trim()) extras.push(preset.lora_palavras_ativacao.trim());
  if (preset.lora.trim()) extras.push(`<lora:${preset.lora.trim()}:${preset.lora_peso}>`);
  return [base, ...extras].join(', ');
}

function caminhoRelativo(caminho) {
  return relative(RAIZ, caminho).split(sep).join('/');
}

async function main() {
  const args = argumentos(process.argv.slice(2));
  if (!TIPOS.includes(args.tipo)) throw new Error(`--tipo deve ser ${TIPOS.join('|')}`);
  if (!args.id || !/^[a-z0-9][a-z0-9_-]*$/.test(args.id)) {
    throw new Error('--id deve conter apenas letras minúsculas, números, underscore ou hífen');
  }
  if (!args.prompt?.trim()) throw new Error('--prompt é obrigatório');
  const quantidade = args.quantidade === undefined ? 4 : Number(args.quantidade);
  if (!Number.isInteger(quantidade) || quantidade < 1) throw new Error('--quantidade deve ser um inteiro positivo');
  const sementeInicial = args.seed === undefined ? -1 : Number(args.seed);
  if (!Number.isInteger(sementeInicial) || sementeInicial < -1 || sementeInicial > 4294967295) {
    throw new Error('--seed deve ser -1 ou um inteiro entre 0 e 4294967295');
  }

  const preset = JSON.parse(await readFile(new URL('./presets.json', import.meta.url), 'utf8'));
  const tipo = preset.tipos[args.tipo];
  const api = await verificarApi(preset.checkpoint);
  if (!api) {
    process.exitCode = 1;
    return;
  }

  const modelo = preset.checkpoint || api.carregado;
  const destino = resolve(RAIZ, 'arte-gerada', 'rascunhos', args.id);
  await mkdir(destino, { recursive: true });
  const lote = new Date().toISOString().replaceAll(':', '').replaceAll('.', '').replaceAll('-', '');
  const promptFinal = montarPrompt(preset, tipo, args.prompt.trim());

  for (let indice = 0; indice < quantidade; indice += 1) {
    const semente = sementeInicial >= 0 ? (sementeInicial + indice) % 4294967296 : -1;
    const parametros = {
      prompt: promptFinal,
      negative_prompt: tipo.negative_prompt,
      seed: semente,
      sampler_name: preset.sampler_name,
      scheduler: preset.scheduler,
      steps: preset.steps,
      cfg_scale: preset.cfg_scale,
      width: tipo.width,
      height: tipo.height,
      batch_size: 1,
      n_iter: 1,
      enable_hr: false,
      send_images: true,
      save_images: false
    };
    if (preset.checkpoint && preset.checkpoint !== api.carregado) {
      parametros.override_settings = { sd_model_checkpoint: preset.checkpoint };
    }

    let resposta;
    try {
      resposta = await respostaJson('/sdapi/v1/txt2img', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parametros)
      }, 600000);
    } catch (erro) {
      throw new Error(`Falha na geração ${indice + 1}/${quantidade}: ${erro.message}`);
    }
    if (!Array.isArray(resposta.images) || !resposta.images[0]) throw new Error('A API não retornou imagem');

    let info = {};
    try { info = JSON.parse(resposta.info || '{}'); } catch { info = {}; }
    const sementeReal = info.seed ?? resposta.all_seeds?.[0] ?? semente;
    const nome = `${args.id}-${lote}-${String(indice + 1).padStart(2, '0')}`;
    const arquivo = resolve(destino, `${nome}.png`);
    await writeFile(arquivo, Buffer.from(resposta.images[0], 'base64'));
    const metadados = {
      id: args.id,
      tipo: args.tipo,
      prompt: args.prompt.trim(),
      prompt_final: promptFinal,
      semente: sementeReal,
      modelo,
      lora: preset.lora || '',
      lora_peso: preset.lora ? preset.lora_peso : null,
      lora_palavras_ativacao: preset.lora ? preset.lora_palavras_ativacao : '',
      data: new Date().toISOString(),
      arquivo: caminhoRelativo(arquivo),
      parametros,
      resposta_info: info
    };
    await writeFile(resolve(destino, `${nome}.json`), `${JSON.stringify(metadados, null, 2)}\n`, 'utf8');
    console.log(caminhoRelativo(arquivo));
  }
}

main().catch((erro) => {
  console.error(erro.message);
  process.exitCode = 1;
});
