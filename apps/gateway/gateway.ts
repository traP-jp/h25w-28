import { defineConfig, HTTPTransport, WSTransport } from '@graphql-hive/gateway';

const AUTHZ_ENDPOINT = process.env['AUTHZ_ENDPOINT'] || 'http://localhost:4003/graphql';

export const gatewayConfig = defineConfig({
  supergraph: '../../supergraph/supergraph.graphql',

  // NOTE: In WSL2, the kernel release contains "microsoft", so Hive Gateway defaults to 127.0.0.1.
  // We override it explicitly so Docker/container access works.
  host: process.env['HOST'] || '0.0.0.0',
  port: parseInt(process.env['PORT'] || '4000', 10),

  // Subscription Configuration
  disableWebsockets: true, // Disable client-side WebSockets (SSE only)
  transports: {
    http: HTTPTransport,
    ws: WSTransport,
  },
  transportEntries: {
    messages: {
      headers: [['apollo-require-preflight', 'true']],
      options: {
        subscriptions: {
          kind: 'ws',
          location: 'ws://localhost:4007/graphql',
        },
      },
    },
  },

  propagateHeaders: {
    fromClientToSubgraphs: ({ request }) => {
      const headers: Record<string, string> = {};
      const authUser = request.headers.get('x-auth-user');
      const authRoles = request.headers.get('x-auth-roles');
      if (authUser) headers['x-auth-user'] = authUser;
      if (authRoles) headers['x-auth-roles'] = authRoles;
      return headers;
    },
  },
  plugins: () => [
    {
      async onRequest({ request }: { request: Request }) {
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
          request.headers.set('x-auth-user', forwardedUser);
          request.headers.set('x-auth-roles', roles.join(','));
        } catch (error) {
          console.error('Authz system failure:', error);
          // Fail closed: Do NOT allow request to proceed if authz fails
          throw new Error('InternalServerError: Authorization system unavailable');
        }
      },
    },
  ],
});

async function fetchRoles(userId: string): Promise<string[]> {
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

  const json = (await res.json()) as { data?: { roles?: string[] }; errors?: any[] };

  if (json.errors) {
    throw new Error(`Authz GraphQL error: ${JSON.stringify(json.errors)}`);
  }

  return json.data?.roles ?? []; // Return empty if no roles, but success
}
