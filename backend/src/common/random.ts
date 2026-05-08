export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function chance(percent: number): boolean {
  return Math.random() * 100 < percent;
}

export function sample<T>(items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error('Cannot sample an empty list');
  }

  return items[randomInt(0, items.length - 1)] as T;
}
