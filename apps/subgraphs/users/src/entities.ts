/**
 * User Entity for GraphQL Federation
 */
import { Directive, Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';

@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id!: string;

  @Field()
  username!: string;

  @Field({ nullable: true })
  displayName?: string;

  @Field({ nullable: true })
  avatarUrl?: string;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

export enum GroupRole {
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
}

registerEnumType(GroupRole, {
  name: 'GroupRole',
  description: 'Role of a user in a group',
});

@ObjectType()
@Directive('@key(fields: "id")')
export class Group {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field({ nullable: true })
  description?: string;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType()
export class GroupMembership {
  @Field(() => ID)
  id!: string;

  @Field(() => User)
  user!: User;

  @Field(() => Group)
  group!: Group;

  @Field(() => GroupRole)
  role!: GroupRole;

  @Field()
  joinedAt!: Date;
}
