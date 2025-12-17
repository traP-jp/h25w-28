"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reorderByKey = reorderByKey;
function reorderByKey(keys, rows, keyFn) {
    const map = new Map();
    rows.forEach((r) => map.set(keyFn(r), r));
    return keys.map((k) => map.get(k));
}
//# sourceMappingURL=reorder.js.map