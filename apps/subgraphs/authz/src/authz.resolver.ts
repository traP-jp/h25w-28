import { Resolver, Query, Args } from '@nestjs/graphql';

@Resolver()
export class AuthzResolver {
  // userId → roles のマッピング（実際は DB から取得）
  private userRoles: Record<string, string[]> = {
    '1': ['admin', 'user'],
    '2': ['user'],
    'dev-user': ['admin', 'user'],
  };

  @Query(() => [String])
  roles(@Args('userId') userId: string): string[] {
    return this.userRoles[userId] || ['guest'];
  }
}
