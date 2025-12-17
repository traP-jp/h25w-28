"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gatewayConfig = void 0;
const gateway_1 = require("@graphql-hive/gateway");
const AUTHZ_ENDPOINT = process.env['AUTHZ_ENDPOINT'] || 'http://localhost:4003/graphql';
exports.gatewayConfig = (0, gateway_1.defineConfig)({
    supergraph: '../../supergraph/supergraph.graphql',
    propagateHeaders: {
        fromClientToSubgraphs: ({ request }) => {
            const headers = {};
            const authUser = request.headers.get('x-auth-user');
            const authRoles = request.headers.get('x-auth-roles');
            if (authUser)
                headers['x-auth-user'] = authUser;
            if (authRoles)
                headers['x-auth-roles'] = authRoles;
            return headers;
        }
    },
    plugins: () => [
        {
            async onRequest({ request }) {
                const forwardedUser = request.headers.get('x-forwarded-user');
                // 1. Validation (Design compliant)
                if (!forwardedUser) {
                    throw new Error('Unauthorized: x-forwarded-user header required');
                }
                // Simple alphanumeric check as example format validation
                if (!/^[a-zA-Z0-9-]+$/.test(forwardedUser)) {
                    throw new Error('BadRequest: Invalid x-forwarded-user format');
                }
                try {
                    // 2. Authz Fetch (Fail Closed strategy)
                    const roles = await fetchRoles(forwardedUser);
                    // 3. Propagate headers (x-auth-user, x-auth-roles)
                    // Modifying the request headers in onRequest propagates to the execution context
                    request.headers.set('x-auth-user', forwardedUser);
                    request.headers.set('x-auth-roles', roles.join(','));
                }
                catch (error) {
                    console.error('Authz system failure:', error);
                    // Fail closed: Do NOT allow request to proceed if authz fails
                    throw new Error('InternalServerError: Authorization system unavailable');
                }
            },
        },
    ],
});
async function fetchRoles(userId) {
    const query = `query Roles($userId: String!) { roles(userId: $userId) }`;
    // We throw errors here to trigger the fail-closed catch block above
    const res = await fetch(AUTHZ_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query, variables: { userId } }),
    });
    if (!res.ok) {
        throw new Error(`Authz fetch failed: ${res.status}`);
    }
    const json = await res.json();
    if (json.errors) {
        throw new Error(`Authz GraphQL error: ${JSON.stringify(json.errors)}`);
    }
    return json.data?.roles ?? []; // Return empty if no roles, but success
}
//# sourceMappingURL=gateway.config.js.map