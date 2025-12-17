import DataLoader from 'dataloader';
import { reorderByKey } from './reorder';
export { reorderByKey };
export declare function createLoader<K, V>(batchFn: (keys: readonly K[]) => Promise<V[]>): DataLoader<K, V>;
//# sourceMappingURL=index.d.ts.map