import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (nome) => JSON.parse(readFileSync(path.join(raiz, 'data', `${nome}.json`), 'utf8'));

const mundo = ler('mundo');
const mapasDados = ler('mapas');
const monstrosDados = ler('monstros');
const inventario = ler('inventario');
const profissoes = ler('profissoes');
const viagem = ler('viagem');
const npcsDados = ler('npcs');
const missoesDados = ler('missoes');

const erros = [];
const erro = (codigo, mensagem) => erros.push(`[${codigo}] ${mensagem}`);
const oposta = { norte: 'sul', sul: 'norte', leste: 'oeste', oeste: 'leste' };
const mapasMundo = new Map(mundo.mapas.map((mapa) => [mapa.id, mapa]));
const mapas = new Map(mapasDados.mapas.map((mapa) => [mapa.id, mapa]));
const monstros = [...monstrosDados.catalogo.comuns, ...monstrosDados.catalogo.chefes];
const monstrosPorId = new Map(monstros.map((monstro) => [monstro.id, monstro]));
const npcs = new Map(npcsDados.npcs.map((npc) => [npc.id, npc]));
const faccoes = new Set(mundo.faccoes.map((faccao) => faccao.id));
const consumiveis = new Map(npcsDados.catalogo_consumiveis.map((item) => [item.item_id, item]));
const itensBase = new Set(inventario.itens_base.map((item) => item.item_id));
const materiais = new Set([...inventario.materiais.comuns, ...inventario.materiais.chefes].map((item) => item.item_id));
const recursosColeta = new Set(profissoes.recursos.comuns_adicionais.map((item) => item.item_id));
const itens = new Set([...itensBase, ...materiais, ...recursosColeta, ...consumiveis.keys()]);
const pontosCatalogo = new Map(profissoes.pontos_coleta.catalogo.map((ponto) => [ponto.ponto_id, ponto]));
const idsGlobais = new Set();
if (mundo.mapas.length !== mapasMundo.size) erro('mapa_mundo_duplicado', 'ID de mapa duplicado em mundo.json.');
if (mapasDados.mapas.length !== mapas.size) erro('mapa_duplicado', 'ID de mapa duplicado em mapas.json.');
if (npcsDados.npcs.length !== npcs.size) erro('npc_duplicado', 'ID de NPC duplicado em npcs.json.');

function idUnico(id, contexto) {
  if (!id || typeof id !== 'string') {
    erro('id_ausente', `${contexto}: ID ausente ou inválido.`);
    return;
  }
  if (idsGlobais.has(id)) erro('id_duplicado', `${contexto}: ID duplicado "${id}".`);
  idsGlobais.add(id);
}

function pontoValido(mapa, ponto, contexto) {
  if (!ponto || !Number.isInteger(ponto.x) || !Number.isInteger(ponto.y)) {
    erro('posicao_invalida', `${contexto}: coordenadas inteiras são obrigatórias.`);
    return;
  }
  if (!mapa.tamanho || ponto.x < 0 || ponto.y < 0 || ponto.x >= mapa.tamanho.largura || ponto.y >= mapa.tamanho.altura) {
    erro('fora_limites', `${contexto}: (${ponto.x}, ${ponto.y}) fora dos limites de ${mapa.id}.`);
    return;
  }
  for (const obstaculo of mapa.obstaculos ?? []) {
    if (ponto.x >= obstaculo.x && ponto.x < obstaculo.x + obstaculo.largura && ponto.y >= obstaculo.y && ponto.y < obstaculo.y + obstaculo.altura) {
      erro('posicao_obstaculo', `${contexto}: (${ponto.x}, ${ponto.y}) dentro de obstáculo ${obstaculo.tipo}.`);
    }
  }
}

function areaValida(mapa, area, contexto) {
  if (![area.x, area.y, area.largura, area.altura].every(Number.isInteger) || area.largura <= 0 || area.altura <= 0) {
    erro('area_invalida', `${contexto}: retângulo inválido.`);
    return;
  }
  if (area.x < 0 || area.y < 0 || area.x + area.largura > mapa.tamanho.largura || area.y + area.altura > mapa.tamanho.altura) {
    erro('area_fora_limites', `${contexto}: área fora dos limites de ${mapa.id}.`);
    return;
  }
  for (const obstaculo of mapa.obstaculos ?? []) {
    const separado = area.x + area.largura <= obstaculo.x || obstaculo.x + obstaculo.largura <= area.x || area.y + area.altura <= obstaculo.y || obstaculo.y + obstaculo.altura <= area.y;
    if (!separado) erro('area_obstaculo', `${contexto}: área cruza obstáculo ${obstaculo.tipo}.`);
  }
}

// Estrutura dos mapas e cobertura de níveis.
for (const [id, mundoMapa] of mapasMundo) {
  const mapa = mapas.get(id);
  if (!mapa) {
    erro('mapa_ausente', `mundo.json referencia ${id}, ausente em mapas.json.`);
    continue;
  }
  if (!mapa.tamanho || mapa.tamanho.largura <= 0 || mapa.tamanho.altura <= 0) erro('tamanho_ausente', `${id}: tamanho válido é obrigatório.`);
  if (mapa.nivel_recomendado < mundoMapa.nivel_min || mapa.nivel_recomendado > mundoMapa.nivel_max) erro('nivel_mapa', `${id}: nível recomendado fora da faixa ${mundoMapa.nivel_min}–${mundoMapa.nivel_max}.`);
  for (const campo of ['conexoes', 'monstros', 'areas_surgimento', 'npcs', 'pontos_coleta']) {
    if (!Array.isArray(mapa[campo])) erro('campo_ausente', `${id}: ${campo} deve ser uma lista.`);
  }
  if (!mapa.ressonador) erro('ressonador_ausente', `${id}: um ressonador é obrigatório.`);
}
for (const id of mapas.keys()) if (!mapasMundo.has(id)) erro('mapa_extra', `mapas.json contém ${id}, ausente em mundo.json.`);
for (let nivel = 5; nivel <= 100; nivel += 1) {
  if (![...mapasMundo.values()].some((mapa) => !mapa.seguro && nivel >= mapa.nivel_min && nivel <= mapa.nivel_max)) erro('zona_ausente', `Nível ${nivel} sem zona de combate.`);
}

// Conexões recíprocas, chegadas e ressonadores junto a uma entrada.
for (const [id, mundoMapa] of mapasMundo) {
  const mapa = mapas.get(id);
  if (!mapa?.tamanho) continue;
  const conexoes = mapa.conexoes ?? [];
  const destinos = new Set();
  for (const conexao of conexoes) {
    if (destinos.has(conexao.destino)) erro('conexao_duplicada', `${id}: destino repetido ${conexao.destino}.`);
    destinos.add(conexao.destino);
    const destinoMundo = mapasMundo.get(conexao.destino);
    const destino = mapas.get(conexao.destino);
    if (!destinoMundo || !destino) {
      erro('conexao_destino', `${id}: destino inexistente ${conexao.destino}.`);
      continue;
    }
    if (!mundoMapa.conexoes.includes(conexao.destino)) erro('conexao_extra', `${id} → ${conexao.destino} não existe em mundo.json.`);
    if (!destinoMundo.conexoes.includes(id)) erro('conexao_mundo_irreciproca', `mundo.json não tem ${conexao.destino} → ${id}.`);
    const reciproca = (destino.conexoes ?? []).find((item) => item.destino === id);
    if (!reciproca) erro('conexao_irreciproca', `${conexao.destino} não retorna para ${id}.`);
    else if (reciproca.borda !== oposta[conexao.borda]) erro('borda_oposta', `${id} (${conexao.borda}) ↔ ${conexao.destino} (${reciproca.borda}).`);
    if (oposta[conexao.borda] === undefined) erro('borda_invalida', `${id}: borda ${conexao.borda}.`);
    pontoValido(destino, conexao.ponto_chegada, `${id} → ${conexao.destino}, chegada`);
  }
  for (const destino of mundoMapa.conexoes) if (!destinos.has(destino)) erro('conexao_ausente', `${id} → ${destino} existe em mundo.json, mas não em mapas.json.`);
  const ressonador = mapa.ressonador;
  if (ressonador) {
    idUnico(ressonador.id, `${id}, ressonador`);
    pontoValido(mapa, ressonador, `${id}, ressonador ${ressonador.id}`);
    const entradas = [...mapas.values()].flatMap((origem) => (origem.conexoes ?? []).filter((conexao) => conexao.destino === id).map((conexao) => conexao.ponto_chegada)).filter(Boolean);
    if (entradas.length && !entradas.some((ponto) => Math.abs(ponto.x - ressonador.x) + Math.abs(ponto.y - ressonador.y) <= 2)) {
      erro('ressonador_entrada', `${id}: ressonador fora da entrada.`);
    }
  }
}

// Catálogo de monstros e áreas de surgimento.
const areasPorMonstro = new Map();
for (const monstro of monstros) {
  if (monstrosPorId.get(monstro.id) !== monstro) erro('monstro_duplicado', `ID de monstro duplicado ${monstro.id}.`);
  const mundoMapa = mapasMundo.get(monstro.mapa_id);
  const mapa = mapas.get(monstro.mapa_id);
  if (!mundoMapa || !mapa) {
    erro('monstro_mapa', `${monstro.id}: mapa inexistente ${monstro.mapa_id}.`);
    continue;
  }
  if (monstro.nivel < mundoMapa.nivel_min || monstro.nivel > mundoMapa.nivel_max) erro('monstro_nivel', `${monstro.id}: nível ${monstro.nivel} fora de ${mundoMapa.nivel_min}–${mundoMapa.nivel_max}.`);
  if (!(mapa.monstros ?? []).includes(monstro.nome)) erro('monstro_lista', `${monstro.id}: nome ausente em ${monstro.mapa_id}.monstros.`);
  areasPorMonstro.set(monstro.id, []);
}
for (const mapa of mapasDados.mapas) {
  const esperados = monstros.filter((monstro) => monstro.mapa_id === mapa.id);
  for (const nome of mapa.monstros ?? []) {
    if (!esperados.some((monstro) => monstro.nome === nome)) erro('monstro_lista_extra', `${mapa.id}: monstro inexistente ou de outro mapa "${nome}".`);
  }
  for (const area of mapa.areas_surgimento ?? []) {
    idUnico(area.id, `${mapa.id}, área de surgimento`);
    areaValida(mapa, area, `${mapa.id}, área ${area.id}`);
    const monstro = monstrosPorId.get(area.monstro_id);
    if (!monstro) erro('surgimento_monstro', `${area.id}: monstro inexistente ${area.monstro_id}.`);
    else {
      if (monstro.mapa_id !== mapa.id) erro('surgimento_mapa', `${area.id}: monstro pertence a ${monstro.mapa_id}.`);
      areasPorMonstro.get(monstro.id)?.push(area.id);
    }
  }
  for (const monstro of esperados) if ((areasPorMonstro.get(monstro.id) ?? []).length === 0) erro('surgimento_ausente', `${monstro.id}: área ausente em ${mapa.id}.`);
}
for (const [monstroId, areas] of areasPorMonstro) if (areas.length > 1) erro('surgimento_duplicado', `${monstroId}: ${areas.length} áreas.`);
const niveisComuns = monstrosDados.catalogo.comuns.map((monstro) => monstro.nivel).sort((a, b) => a - b);
for (let indice = 1; indice < niveisComuns.length; indice += 1) {
  if (niveisComuns[indice] - niveisComuns[indice - 1] > 4) erro('salto_nivel', `Salto de comuns ${niveisComuns[indice - 1]} → ${niveisComuns[indice]}.`);
}

// Pontos de coleta: um posicionamento por ponto do catálogo.
for (const ponto of pontosCatalogo.values()) {
  if (!profissoes.profissoes.some((profissao) => profissao.id === ponto.profissao_id)) erro('coleta_profissao', `${ponto.ponto_id}: profissão inexistente ${ponto.profissao_id}.`);
  if (!mapasMundo.has(ponto.mapa_id)) erro('coleta_catalogo_mapa', `${ponto.ponto_id}: mapa inexistente ${ponto.mapa_id}.`);
  if (!itens.has(ponto.item_id)) erro('coleta_item', `${ponto.ponto_id}: item inexistente ${ponto.item_id}.`);
}
const coletasPorPonto = new Map([...pontosCatalogo.keys()].map((id) => [id, 0]));
for (const mapa of mapasDados.mapas) {
  for (const ponto of mapa.pontos_coleta ?? []) {
    const catalogo = pontosCatalogo.get(ponto.id);
    if (!catalogo) {
      erro('coleta_id', `${mapa.id}: ponto inexistente ${ponto.id}.`);
      continue;
    }
    coletasPorPonto.set(ponto.id, coletasPorPonto.get(ponto.id) + 1);
    if (catalogo.mapa_id !== mapa.id) erro('coleta_mapa', `${ponto.id}: posicionado em ${mapa.id}, esperado ${catalogo.mapa_id}.`);
    pontoValido(mapa, ponto, `${mapa.id}, coleta ${ponto.id}`);
  }
}
for (const [pontoId, quantidade] of coletasPorPonto) if (quantidade !== 1) erro('coleta_quantidade', `${pontoId}: ${quantidade} posicionamentos; esperado 1.`);

// NPCs, falas, facções, lojas e posições.
const npcsPosicionados = new Map([...npcs.keys()].map((id) => [id, 0]));
for (const npc of npcsDados.npcs) {
  if (!mapasMundo.has(npc.mapa_id)) erro('npc_mapa', `${npc.id}: mapa inexistente ${npc.mapa_id}.`);
  if (npc.faccao_id !== null && !faccoes.has(npc.faccao_id)) erro('npc_faccao', `${npc.id}: facção inexistente ${npc.faccao_id}.`);
  if (!['loja', 'cura', 'orientacao', 'reparo', 'treino'].includes(npc.funcao)) erro('npc_funcao', `${npc.id}: função inválida ${npc.funcao}.`);
  if (!npc.falas?.saudacao || npc.falas.dicas?.length !== 2 || !npc.falas.despedida) erro('npc_falas', `${npc.id}: saudação, duas dicas e despedida são obrigatórias.`);
  for (const oferta of npc.loja ?? []) {
    if (!itens.has(oferta.item_id)) erro('loja_item', `${npc.id}: item inexistente ${oferta.item_id}.`);
    if (!Number.isInteger(oferta.preco_eteritas) || oferta.preco_eteritas < 0) erro('loja_preco', `${npc.id}: preço inválido para ${oferta.item_id}.`);
    if (consumiveis.has(oferta.item_id) && oferta.preco_eteritas !== consumiveis.get(oferta.item_id).preco_eteritas) erro('loja_preco_consumivel', `${npc.id}: preço divergente para ${oferta.item_id}.`);
  }
}
for (const mapa of mapasDados.mapas) {
  for (const referencia of mapa.npcs ?? []) {
    const npc = npcs.get(referencia.id);
    if (!npc) {
      erro('npc_referencia', `${mapa.id}: NPC inexistente ${referencia.id}.`);
      continue;
    }
    npcsPosicionados.set(npc.id, npcsPosicionados.get(npc.id) + 1);
    if (npc.mapa_id !== mapa.id) erro('npc_mapa_referencia', `${npc.id}: posicionado em ${mapa.id}, esperado ${npc.mapa_id}.`);
    pontoValido(mapa, referencia, `${mapa.id}, NPC ${npc.id}`);
  }
}
for (const [npcId, quantidade] of npcsPosicionados) if (quantidade !== 1) erro('npc_posicao', `${npcId}: ${quantidade} posicionamentos; esperado 1.`);

// Missões, objetivos, recompensas e pré-requisitos.
const missoes = [missoesDados.tutorial, ...missoesDados.campanha, ...missoesDados.missoes_faccoes, ...missoesDados.diarias];
const missoesPorId = new Map();
for (const missao of missoes) {
  if (missoesPorId.has(missao.id)) erro('missao_duplicada', `ID de missão duplicado ${missao.id}.`);
  missoesPorId.set(missao.id, missao);
}
for (const missao of missoes) {
  if (!Number.isInteger(missao.nivel_minimo) || missao.nivel_minimo < 1 || missao.nivel_minimo > 100) erro('missao_nivel', `${missao.id}: nível mínimo inválido.`);
  if (missao.faccao_id !== undefined && !faccoes.has(missao.faccao_id)) erro('missao_faccao', `${missao.id}: facção inexistente ${missao.faccao_id}.`);
  if (missao.mapa_id) {
    const mapa = mapasMundo.get(missao.mapa_id);
    if (!mapa) erro('missao_mapa', `${missao.id}: mapa inexistente ${missao.mapa_id}.`);
    else if (missao.nivel_minimo < mapa.nivel_min || missao.nivel_minimo > mapa.nivel_max) erro('missao_faixa', `${missao.id}: nível ${missao.nivel_minimo} fora de ${mapa.nivel_min}–${mapa.nivel_max}.`);
  }
  if (missao.pre_requisito !== null && !missoesPorId.has(missao.pre_requisito)) erro('missao_pre_requisito', `${missao.id}: pré-requisito inexistente ${missao.pre_requisito}.`);
  if (!Array.isArray(missao.objetivos) || missao.objetivos.length === 0) erro('missao_objetivos', `${missao.id}: objetivos ausentes.`);
  for (const objetivo of missao.objetivos ?? []) {
    if (!Number.isInteger(objetivo.quantidade) || objetivo.quantidade <= 0) erro('objetivo_quantidade', `${missao.id}: quantidade inválida em ${objetivo.tipo}.`);
    if (objetivo.tipo === 'matar') {
      if (monstrosPorId.get(objetivo.monstro_id)?.rank !== 'comum') erro('objetivo_monstro', `${missao.id}: comum inexistente ${objetivo.monstro_id}.`);
    } else if (objetivo.tipo === 'derrotar_chefe') {
      if (monstrosPorId.get(objetivo.monstro_id)?.rank !== 'chefe') erro('objetivo_chefe', `${missao.id}: chefe inexistente ${objetivo.monstro_id}.`);
      if (!viagem.acesso_chefes.some((acesso) => acesso.chefe_id === objetivo.monstro_id)) erro('objetivo_acesso', `${missao.id}: chefe sem acesso ${objetivo.monstro_id}.`);
    } else if (objetivo.tipo === 'coletar') {
      if (!materiais.has(objetivo.item_id) && !recursosColeta.has(objetivo.item_id)) erro('objetivo_item', `${missao.id}: material inexistente ${objetivo.item_id}.`);
    } else if (objetivo.tipo === 'falar') {
      if (!npcs.has(objetivo.npc_id)) erro('objetivo_npc', `${missao.id}: NPC inexistente ${objetivo.npc_id}.`);
    } else if (objetivo.tipo === 'visitar') {
      const destino = mapasMundo.get(objetivo.mapa_id);
      if (!destino) erro('objetivo_mapa', `${missao.id}: mapa inexistente ${objetivo.mapa_id}.`);
      else if (missao.id !== 'tutorial_ressonancia' && missao.nivel_minimo < destino.nivel_min) erro('objetivo_nivel_mapa', `${missao.id}: nível ${missao.nivel_minimo} insuficiente para ${objetivo.mapa_id}.`);
    } else erro('objetivo_tipo', `${missao.id}: tipo desconhecido ${objetivo.tipo}.`);
  }
  if (!missao.recompensas || missao.recompensas.xp < 0 || missao.recompensas.eteritas < 0) erro('missao_recompensas', `${missao.id}: recompensas inválidas.`);
  for (const recompensa of missao.recompensas?.itens ?? []) {
    if (!itens.has(recompensa.item_id)) erro('recompensa_item', `${missao.id}: item inexistente ${recompensa.item_id}.`);
    if (!Number.isInteger(recompensa.quantidade) || recompensa.quantidade <= 0) erro('recompensa_quantidade', `${missao.id}: quantidade inválida para ${recompensa.item_id}.`);
  }
}
for (const missao of missoes) {
  const caminho = new Set();
  let atual = missao;
  while (atual?.pre_requisito) {
    if (caminho.has(atual.id)) {
      erro('missao_ciclo', `Ciclo detectado em ${missao.id}.`);
      break;
    }
    caminho.add(atual.id);
    atual = missoesPorId.get(atual.pre_requisito);
    if (!atual) break;
  }
}
const zonasCampanha = missaoDataZonas();
function missaoDataZonas() {
  return mundo.mapas.filter((mapa) => !mapa.seguro).map((mapa) => mapa.id);
}
if (JSON.stringify(missoesDados.campanha.map((missao) => missao.mapa_id)) !== JSON.stringify(zonasCampanha)) erro('campanha_zonas', 'Campanha deve ter um capítulo por zona de combate, na ordem de mundo.json.');
for (const faccao of faccoes) {
  const quantidade = missoesDados.missoes_faccoes.filter((missao) => missao.faccao_id === faccao).length;
  if (quantidade !== 3) erro('faccao_missoes', `${faccao}: ${quantidade} missões; esperado 3.`);
}
if (missoesDados.diarias.length !== 3) erro('diarias_quantidade', `${missoesDados.diarias.length} diárias; esperado 3.`);

// Acessos de chefes usados por missões e portões.
for (const acesso of viagem.acesso_chefes) {
  const chefe = monstrosPorId.get(acesso.chefe_id);
  const mapa = mapasMundo.get(acesso.mapa_id);
  if (!chefe || chefe.rank !== 'chefe') erro('acesso_chefe', `Chefe inexistente ${acesso.chefe_id}.`);
  if (!mapa) erro('acesso_mapa', `${acesso.chefe_id}: mapa inexistente ${acesso.mapa_id}.`);
  else {
    if (chefe?.mapa_id !== acesso.mapa_id) erro('acesso_mapa_divergente', `${acesso.chefe_id}: mapa divergente ${acesso.mapa_id}.`);
    if (acesso.nivel_minimo < mapa.nivel_min || acesso.nivel_minimo > mapa.nivel_max) erro('acesso_nivel', `${acesso.chefe_id}: acesso fora da faixa do mapa.`);
  }
  if (acesso.chefe_exigido && !monstrosPorId.has(acesso.chefe_exigido)) erro('acesso_pre_requisito', `${acesso.chefe_id}: chefe exigido inexistente ${acesso.chefe_exigido}.`);
}
for (const portao of viagem.portoes_progressao) {
  if (!mapasMundo.has(portao.destino_mapa_id)) erro('portao_mapa', `Destino inexistente ${portao.destino_mapa_id}.`);
  if (monstrosPorId.get(portao.chefe_id)?.rank !== 'chefe') erro('portao_chefe', `Chefe inexistente ${portao.chefe_id}.`);
}

if (erros.length) {
  console.error(`Foram encontrados ${erros.length} erros:`);
  for (const mensagem of erros) console.error(mensagem);
  process.exitCode = 1;
} else {
  const areas = mapasDados.mapas.reduce((total, mapa) => total + mapa.areas_surgimento.length, 0);
  const coletas = mapasDados.mapas.reduce((total, mapa) => total + mapa.pontos_coleta.length, 0);
  console.log(`Dados válidos: ${mapas.size} mapas, ${monstros.length} monstros, ${areas} áreas, ${coletas} coletas, ${npcs.size} NPCs e ${missoes.length} missões.`);
  console.log('Reciprocidade, IDs, níveis, limites, obstáculos, objetivos, recompensas e pré-requisitos verificados.');
}
