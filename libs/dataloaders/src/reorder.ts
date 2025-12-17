export function reorderByKey<K, V>(
  keys: readonly K[],
  rows: readonly V[],
  keyFn: (row: V) => K
): V[] {
  const map = new Map<K, V>();
  rows.forEach((r) => map.set(keyFn(r), r));
  return keys.map((k) => map.get(k) as V);
}
