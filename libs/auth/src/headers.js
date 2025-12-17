"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAuthContextFromHeaders = getAuthContextFromHeaders;
function getAuthContextFromHeaders(headers) {
    const userId = headers['x-auth-user'] || '';
    const rolesRaw = headers['x-auth-roles'] || '';
    const roles = rolesRaw.split(',').map((s) => s.trim()).filter(Boolean);
    return { userId, roles };
}
//# sourceMappingURL=headers.js.map