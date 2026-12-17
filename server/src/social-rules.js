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
