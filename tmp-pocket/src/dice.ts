export type RollDie = (sides: number) => number;

const randomDie: RollDie = (sides) => Math.floor(Math.random() * sides) + 1;

export function roll(expression: string, rollDie: RollDie = randomDie): number {
  const match = /^(\d*)d(\d+)([+-]\d+)?$/i.exec(expression.replaceAll(' ', ''));
  if (!match) throw new Error(`Can't read "${expression}"`);

  const count = Number(match[1] || 1);
  const sides = Number(match[2]);
  const bonus = Number(match[3] ?? 0);
  if (count < 1 || count > 100 || sides < 1) throw new Error(`Can't roll "${expression}"`);

  let total = bonus;
  for (let i = 0; i < count; i++) total += rollDie(sides);
  return total;
}
