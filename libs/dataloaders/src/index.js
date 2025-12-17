"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.reorderByKey = void 0;
exports.createLoader = createLoader;
const dataloader_1 = __importDefault(require("dataloader"));
const reorder_1 = require("./reorder");
Object.defineProperty(exports, "reorderByKey", { enumerable: true, get: function () { return reorder_1.reorderByKey; } });
function createLoader(batchFn) {
    return new dataloader_1.default(batchFn);
}
//# sourceMappingURL=index.js.map