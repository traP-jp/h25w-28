import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { REQUIRE_ROLES_KEY } from './decorators';
import { AuthContext } from './types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_ROLES_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!required || required.length === 0) return true;

    const gql = GqlExecutionContext.create(context);
    const ctx = gql.getContext<{ auth: AuthContext }>();
    const roles = ctx.auth?.roles ?? [];

    return required.some((r) => roles.includes(r));
  }
}
