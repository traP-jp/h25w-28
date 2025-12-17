import { Resolver, Query, ResolveField, Parent } from '@nestjs/graphql';
import { Directive, Field, ID, ObjectType } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { RolesGuard, RequireRoles } from '@federation/auth';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id!: string;
}

@ObjectType()
export class Post {
  @Field(() => ID)
  id!: string;

  @Field()
  title!: string;

  @Field()
  content!: string;

  @Field(() => User)
  author!: User;
}

@Resolver(() => Post)
@UseGuards(RolesGuard)
export class PostResolver {
  private mockPosts = [
    { id: '1', title: 'Hello World', content: 'First post', authorId: '1' },
    { id: '2', title: 'GraphQL is great', content: 'Second post', authorId: '2' },
  ];

  @Query(() => [Post])
  @RequireRoles('user', 'admin')
  posts(): Post[] {
    return this.mockPosts.map((p) => ({
      ...p,
      author: { id: p.authorId },
    }));
  }

  @ResolveField(() => User)
  author(@Parent() post: { authorId: string }): User {
    return { id: post.authorId };
  }
}
