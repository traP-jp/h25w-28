/**
 * Album Entities for GraphQL Federation
 */
import { Directive, Field, ID, ObjectType } from '@nestjs/graphql';

// Entity stubs for Federation references
@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id!: string;
}

@ObjectType()
@Directive('@key(fields: "id")')
export class Event {
  @Field(() => ID)
  id!: string;
}

// Main Album Entity
@ObjectType()
@Directive('@key(fields: "id")')
export class Album {
  @Field(() => ID)
  id!: string;

  @Field(() => Event)
  event!: Event;

  @Field({ nullable: true })
  title?: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => [Photo])
  photos!: Photo[];

  @Field()
  photoCount!: number;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType()
export class Photo {
  @Field(() => ID)
  id!: string;

  @Field(() => Album)
  album!: Album;

  @Field(() => User)
  uploadedBy!: User;

  @Field()
  imageKey!: string;

  @Field()
  imageUrl!: string;

  @Field()
  thumbnailKey!: string;

  @Field()
  thumbnailUrl!: string;

  @Field({ nullable: true })
  caption?: string;

  @Field({ nullable: true })
  takenAt?: Date;

  @Field()
  uploadedAt!: Date;
}

@ObjectType()
export class PhotoUploadUrlResult {
  @Field()
  uploadUrl!: string;

  @Field()
  objectKey!: string;
}
