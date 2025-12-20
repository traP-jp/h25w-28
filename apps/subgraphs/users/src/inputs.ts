/**
 * GraphQL Input Types for User and Group mutations
 */
import { Field, InputType, ID } from '@nestjs/graphql';
import { GroupRole } from './entities';

@InputType()
export class CreateGroupInput {
  @Field()
  name!: string;

  @Field({ nullable: true })
  description?: string;
}

@InputType()
export class UpdateGroupInput {
  @Field({ nullable: true })
  name?: string;

  @Field({ nullable: true })
  description?: string;
}

@InputType()
export class AddGroupMemberInput {
  @Field(() => ID)
  groupId!: string;

  @Field(() => ID)
  userId!: string;

  @Field(() => GroupRole, { defaultValue: GroupRole.MEMBER })
  role?: GroupRole;
}

@InputType()
export class UpdateUserInput {
  @Field({ nullable: true })
  displayName?: string;

  @Field({ nullable: true })
  avatarUrl?: string;
}
