export function mintChunks(total: bigint, max: bigint): bigint[] {
  if (max <= 0n) throw new Error("The mint limit must be above zero.");
  const chunks: bigint[] = [];
  let left = total;
  while (left > 0n) {
    const chunk = left < max ? left : max;
    chunks.push(chunk);
    left -= chunk;
  }
  return chunks;
}
