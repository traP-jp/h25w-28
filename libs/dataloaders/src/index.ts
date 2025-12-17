import DataLoader from 'dataloader';
import { reorderByKey } from './reorder';

export { reorderByKey };

export function createLoader<K, V>(
  batchFn: (keys: readonly K[]) => Promise<V[]>
): DataLoader<K, V> {
  return new DataLoader(batchFn);
}
