import { AuthContext } from './types';

export function getAuthContextFromHeaders(
  headers: Record<string, string | string[] | undefined>
): AuthContext {
  const userId = (headers['x-auth-user'] as string) || '';
  const rolesRaw = (headers['x-auth-roles'] as string) || '';
  const roles = rolesRaw.split(',').map((s) => s.trim()).filter(Boolean);

  // Dev-user bypass for localhost
  if (!userId) {
    const host = (headers['host'] as string) || '';
    const forwardedHost = (headers['x-forwarded-host'] as string) || '';

    if (host.includes('localhost') || forwardedHost.includes('localhost')) {
      return {
        userId: 'dev-user',
        roles: ['user', 'admin']
      };
    }
  }

  return { userId, roles };
}
