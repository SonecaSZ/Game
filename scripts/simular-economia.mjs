import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arquivos = ['personagem', 'monstros', 'inventario', 'refino', 'clans', 'social'];
const dados = Object.fromEntries(await Promise.all(arquivos.map(async (nome) => [
  nome,
  JSON.parse(await readFile(path.join(raiz, 'data', `${nome}.json`), 'utf8')),
])));

// Premissas propostas, deliberadamente separadas dos dados atuais.
const ABATES_POR_HORA = 300; // 12 s por abate, incluindo combate, deslocamento e respawn.
const GOLPES_TREINO_POR_HORA = 1800;
const XP_TREINO_POR_GOLPE = 10;
const RESERVA_CONSUMIVEIS = 0.10;
const MULTIPLICADOR_ETERITA_CHEFE = 20;
const NIVEL_ITEM_REFINO = 20;
const NIVEL_PERSONAGEM_REFINO = 20;

const comuns = dados.monstros.catalogo.comuns;
const regraComum = dados.inventario.tabelas_drops.regra_comum;
const probabilidadeMaterial = regraComum.resultados.find((r) => r.resultado === 'material_do_mapa').probabilidade / 100;
const probabilidadeEquipamento = regraComum.resultados.find((r) => r.resultado === 'equipamento_aleatorio').probabilidade / 100;
const pesoRaridades = dados.inventario.raridades.reduce((total, raridade) => total + raridade.peso, 0);

const nivelReferenciaMapa = new Map();
for (const monstro of comuns) {
  nivelReferenciaMapa.set(monstro.mapa_id, Math.max(nivelReferenciaMapa.get(monstro.mapa_id) ?? 0, monstro.nivel));
}

function xpProximoNivel(nivel) {
  if (nivel >= dados.personagem.experiencia.nivel_max) return null;
  return 50 * nivel ** 2 + 50 * nivel;
}

function xpProximoNivelProposto(nivel) {
  const atual = xpProximoNivel(nivel);
  if (atual === null || nivel < 60) return atual;
  return 183000 + 3000 * (nivel - 60);
}

function xpMonstroComum(nivel) {
  return Math.floor(20 + 10 * nivel);
}

function escolherMonstro(nivelPersonagem) {
  return comuns
    .filter((monstro) => monstro.nivel <= nivelPersonagem)
    .sort((a, b) => b.nivel - a.nivel || a.id.localeCompare(b.id))[0] ?? null;
}

function precoMaterialComum(itemId) {
  const material = dados.inventario.materiais.comuns.find((item) => item.item_id === itemId);
  if (!material) throw new Error(`Material comum desconhecido: ${itemId}`);
  return Math.max(1, Math.floor(nivelReferenciaMapa.get(material.mapa_id) / 3));
}

function precoMaterialChefe(monstroId) {
  const chefe = dados.monstros.catalogo.chefes.find((monstro) => monstro.id === monstroId);
  if (!chefe) throw new Error(`Chefe desconhecido: ${monstroId}`);
  return 20 * chefe.nivel;
}

function precoEquipamentoNpc(nivelItem, multiplicador = 1) {
  return Math.max(1, Math.floor(nivelItem * multiplicador / 3));
}

function precoEquipamentoEsperado(nivelItem) {
  return dados.inventario.raridades.reduce((total, raridade) => (
    total + precoEquipamentoNpc(nivelItem, raridade.multiplicador) * raridade.peso / pesoRaridades
  ), 0);
}

function eteritaPorAbate(monstro) {
  const base = Math.max(1, Math.floor((monstro.nivel + 5) / 10));
  return base * (monstro.rank === 'chefe' ? MULTIPLICADOR_ETERITA_CHEFE : 1);
}

function materialDoMonstro(monstro) {
  const tabela = dados.inventario.tabelas_drops.comuns.find((drop) => drop.id === monstro.tabela_drops_id);
  if (!tabela) throw new Error(`Tabela comum desconhecida: ${monstro.tabela_drops_id}`);
  return dados.inventario.materiais.comuns.find((material) => material.item_id === tabela.material_id);
}

function receitaPorHora(monstro) {
  const material = materialDoMonstro(monstro);
  const precoMaterial = precoMaterialComum(material.item_id);
  const eteritas = eteritaPorAbate(monstro) * ABATES_POR_HORA;
  const materiais = precoMaterial * probabilidadeMaterial * ABATES_POR_HORA;
  const equipamentos = precoEquipamentoEsperado(monstro.nivel) * probabilidadeEquipamento * ABATES_POR_HORA;
  const bruta = eteritas + materiais + equipamentos;
  return {
    monstro_id: monstro.id,
    nivel_monstro: monstro.nivel,
    material_id: material.item_id,
    preco_material: precoMaterial,
    eteritas_por_abate: eteritaPorAbate(monstro),
    receita_eteritas_h: eteritas,
    receita_materiais_h: materiais,
    receita_equipamentos_h: equipamentos,
    receita_bruta_h: bruta,
    receita_liquida_h: bruta * (1 - RESERVA_CONSUMIVEIS),
  };
}

function simularNivel(nivel) {
  const atual = xpProximoNivel(nivel);
  const proposto = xpProximoNivelProposto(nivel);
  if (atual === null) {
    return { nivel, origem: 'nivel_maximo', xp_atual: null, xp_proposto: null, abates_ou_golpes_atual: 0, abates_ou_golpes_proposto: 0, horas_atual: 0, horas_proposto: 0 };
  }
  if (nivel < 5) {
    return {
      nivel,
      origem: 'eco_de_treino',
      xp_atual: atual,
      xp_proposto: proposto,
      xp_por_unidade: XP_TREINO_POR_GOLPE,
      abates_ou_golpes_atual: Math.ceil(atual / XP_TREINO_POR_GOLPE),
      abates_ou_golpes_proposto: Math.ceil(proposto / XP_TREINO_POR_GOLPE),
      horas_atual: Math.ceil(atual / XP_TREINO_POR_GOLPE) / GOLPES_TREINO_POR_HORA,
      horas_proposto: Math.ceil(proposto / XP_TREINO_POR_GOLPE) / GOLPES_TREINO_POR_HORA,
    };
  }
  const monstro = escolherMonstro(nivel);
  const xpPorAbate = xpMonstroComum(monstro.nivel);
  const abatesAtual = Math.ceil(atual / xpPorAbate);
  const abatesProposto = Math.ceil(proposto / xpPorAbate);
  return {
    nivel,
    origem: monstro.id,
    nivel_monstro: monstro.nivel,
    xp_atual: atual,
    xp_proposto: proposto,
    xp_por_unidade: xpPorAbate,
    abates_ou_golpes_atual: abatesAtual,
    abates_ou_golpes_proposto: abatesProposto,
    horas_atual: abatesAtual / ABATES_POR_HORA,
    horas_proposto: abatesProposto / ABATES_POR_HORA,
  };
}

function simularRefino(nivelPersonagem) {
  const receita = receitaPorHora(escolherMonstro(nivelPersonagem));
  return dados.refino.refino.chances_por_refino_destino.slice(0, 5).map(({ destino, chance_percentual }) => {
    const tentativas = 1 / (chance_percentual / 100);
    const materiais = 2 * destino * tentativas;
    const custoAtual = 100 * NIVEL_ITEM_REFINO * destino * tentativas;
    const custoProposto = 50 * NIVEL_ITEM_REFINO * tentativas;
    const custoMateriaisReservados = materiais * receita.preco_material;
    return {
      destino,
      chance_percentual,
      tentativas_esperadas: tentativas,
      materiais_esperados: materiais,
      custo_atual_esperado: custoAtual,
      custo_proposto_esperado: custoProposto,
      horas_atual: (custoAtual + custoMateriaisReservados) / receita.receita_liquida_h,
      horas_proposto: (custoProposto + custoMateriaisReservados) / receita.receita_liquida_h,
    };
  });
}

const niveis = Array.from({ length: 100 }, (_, indice) => simularNivel(indice + 1));
const economia = {
  premissas: {
    abates_por_hora: ABATES_POR_HORA,
    reserva_consumiveis: RESERVA_CONSUMIVEIS,
    eficiencia_offline_proposta: dados.personagem.progressao_offline.eficiencia_rendimento,
    duracao_maxima_offline_horas: dados.personagem.progressao_offline.duracao_maxima_horas,
  },
  cla_nivel_20: {
    custo: dados.clans.cla.custo_criacao_eteritas,
    ...receitaPorHora(escolherMonstro(20)),
  },
  classe_nivel_30: {
    custo: dados.clans.classes.custo_troca_eteritas,
    ...receitaPorHora(escolherMonstro(30)),
  },
};
economia.cla_nivel_20.horas = economia.cla_nivel_20.custo / economia.cla_nivel_20.receita_liquida_h;
economia.classe_nivel_30.horas = economia.classe_nivel_30.custo / economia.classe_nivel_30.receita_liquida_h;
const refinos = simularRefino(NIVEL_PERSONAGEM_REFINO);
const precos = {
  materiais_comuns: dados.inventario.materiais.comuns.map((material) => ({ item_id: material.item_id, npc_compra_por: precoMaterialComum(material.item_id) })),
  materiais_chefes: dados.inventario.materiais.chefes.map((material) => ({ item_id: material.item_id, npc_compra_por: precoMaterialChefe(material.monstro_id) })),
};

// Confere as fórmulas atuais e as metas para que mudanças nos dados não passem despercebidas.
for (const exemplo of dados.personagem.experiencia.tabela_exemplo) {
  assert.equal(xpProximoNivel(exemplo.nivel), exemplo.experiencia_proximo_nivel, `XP divergente no nível ${exemplo.nivel}`);
}
assert.equal(regraComum.resultados.reduce((total, resultado) => total + resultado.probabilidade, 0), 100);
assert.equal(niveis.length, 100);
assert.ok(economia.cla_nivel_20.horas >= 0.75 && economia.cla_nivel_20.horas <= 1.25, 'Meta do clã fora de cerca de 1 h');
assert.ok(economia.classe_nivel_30.horas >= 2.5 && economia.classe_nivel_30.horas <= 3.5, 'Meta da classe fora de cerca de 3 h');
assert.ok(refinos.every((refino) => refino.horas_proposto >= 0.75 && refino.horas_proposto <= 1.25), 'Meta de refino fora de cerca de 1 h');
assert.ok(Math.max(...niveis.slice(59, 99).map((nivel) => nivel.horas_proposto)) <= 1.35, 'Curva proposta ainda pesada após o nível 60');

const resultado = { niveis, economia, refinos, precos };
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(resultado, null, 2));
} else {
  const numero = (valor) => Number(valor.toFixed(2));
  console.log('XP (1–4 usa golpes de treino; 5–99 usa abates; 100 é o máximo)');
  console.table(niveis.map((nivel) => ({
    nivel: nivel.nivel,
    origem: nivel.origem,
    xp_atual: nivel.xp_atual,
    xp_por_unidade: nivel.xp_por_unidade ?? null,
    unidades_atual: nivel.abates_ou_golpes_atual,
    horas_atual: numero(nivel.horas_atual),
    xp_proposto: nivel.xp_proposto,
    unidades_proposto: nivel.abates_ou_golpes_proposto,
    horas_proposto: numero(nivel.horas_proposto),
  })));
  console.log('Metas econômicas líquidas (10% da receita bruta reservada para consumíveis)');
  console.table([economia.cla_nivel_20, economia.classe_nivel_30].map((meta) => ({
    monstro: meta.monstro_id,
    custo: meta.custo,
    receita_bruta_h: numero(meta.receita_bruta_h),
    receita_liquida_h: numero(meta.receita_liquida_h),
    horas: numero(meta.horas),
  })));
  console.log(`Refino de item nível ${NIVEL_ITEM_REFINO}, farmando no nível ${NIVEL_PERSONAGEM_REFINO}`);
  console.table(refinos.map((refino) => ({
    destino: refino.destino,
    tentativas: numero(refino.tentativas_esperadas),
    materiais: numero(refino.materiais_esperados),
    custo_atual: numero(refino.custo_atual_esperado),
    horas_atual: numero(refino.horas_atual),
    custo_proposto: numero(refino.custo_proposto_esperado),
    horas_proposto: numero(refino.horas_proposto),
  })));
  console.log('Preços pelos quais NPCs compram itens do jogador');
  console.table(precos.materiais_comuns);
  console.table(precos.materiais_chefes);
}
