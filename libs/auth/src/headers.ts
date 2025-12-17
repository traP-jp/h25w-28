import { AuthContext } from './types';

export function getAuthContextFromHeaders(
  headers: Record<string, string | string[] | undefined>
): AuthContext {
  const userId = (headers['x-auth-user'] as string) || '';
  const rolesRaw = (headers['x-auth-roles'] as string) || '';
  const roles = rolesRaw.split(',').map((s) => s.trim()).filter(Boolean);

  return { userId, roles };
}
