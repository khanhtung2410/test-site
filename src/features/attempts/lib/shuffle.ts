/**
 * Hash chuỗi 32 bit (xmur3) để biến `seed|salt` thành số nguyên làm seed.
 */
function hashString(value: string): number {
  let hash = 1779033703 ^ value.length;

  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }

  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);

  return (hash ^ (hash >>> 16)) >>> 0;
}

/**
 * Sinh số giả ngẫu nhiên 32 bit (mulberry32), cùng seed luôn cho cùng dãy số.
 */
function createRandom(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates trên bản copy: cùng seed và salt luôn ra cùng thứ tự,
 * và mảng đầu vào không bị thay đổi.
 */
export function shuffle<T>(values: readonly T[], seed: string, salt: string): T[] {
  const result = [...values];
  const random = createRandom(hashString(`${seed}|${salt}`));

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = result[index];
    result[index] = result[swapIndex];
    result[swapIndex] = current;
  }

  return result;
}
