import { Resolver, Query, ResolveReference, Context, Args, Directive, Field, ID, ObjectType } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import DataLoader from 'dataloader';
import { RequireRoles, RolesGuard } from '@federation/auth';

interface GraphQLContext {
  loaders: {
    usersById: DataLoader<string, User>;
  };
}

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field()
  email!: string;
}

@Resolver(() => User)
export class UserResolver {
  private mockUsers = [
    { id: '1', name: 'Alice', email: 'alice@example.com' },
    { id: '2', name: 'Bob', email: 'bob@example.com' },
  ];

  @Query(() => [User])
  users(): User[] {
    return this.mockUsers;
  }

  @Query(() => User, { nullable: true })
  user(@Args('id', { type: () => String }) id: string): User | undefined {
    return this.mockUsers.find((u) => u.id === id);
  }

  @ResolveReference()
  resolveReference(reference: { id: string }, @Context() context: GraphQLContext): Promise<User> {
    return context.loaders.usersById.load(reference.id);
  }
  
  // Example of using RolesGuard
  @Query(() => String)
  @UseGuards(RolesGuard)
  @RequireRoles('admin')
  adminOnlyHello(): string {
    return 'Hello Admin from Users Subgraph';
  }
}
