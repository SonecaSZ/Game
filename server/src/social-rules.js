export const MAX_ETERITAS = 999999999;

export function eteritaForMonster(monster) {
  const base = Math.max(1, Math.floor((monster.nivel + 5) / 10));
  return base * (monster.rank === "chefe" ? 20 : 1);
}

export function marketPublicationFee(totalPrice) {
  return Math.max(1, Math.floor(totalPrice * 0.01));
}

export function marketSaleTax(totalPrice) {
  return Math.floor(totalPrice * 0.05);
}

export function npcPurchasePrice(item, inventoryData, monstersData) {
  if (!item || item.equippedSlot) return 0;
  if (item.itemType === "equipment") {
    const rarity = inventoryData.raridades.find((candidate) => candidate.id === item.rarity);
    return rarity ? Math.max(1, Math.floor(item.itemLevel * rarity.multiplicador / 3)) : 0;
  }
  const common = inventoryData.materiais.comuns.find((candidate) => candidate.item_id === item.itemId);
  if (common) return common.valor_compra_npc ?? 0;
  const bossMaterial = inventoryData.materiais.chefes.find((candidate) => candidate.item_id === item.itemId);
  const boss = bossMaterial ? monstersData.catalogo.chefes.find((candidate) => candidate.id === bossMaterial.monstro_id) : null;
  if (boss) return inventoryData.compra_por_npcs.multiplicador_material_chefe * boss.nivel;
  const gem = /^gema_de_(lamina|arcano|guarda|vida|energia)_t([123])$/.exec(item.itemId);
  return gem ? inventoryData.compra_por_npcs.precos_gema_por_tier[gem[2]] ?? 0 : 0;
}
