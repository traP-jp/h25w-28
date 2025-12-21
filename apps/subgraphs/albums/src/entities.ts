/**
 * Album Entities for GraphQL Federation
 */
import { Directive, Field, ID, Int, ObjectType } from '@nestjs/graphql';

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

// ChannelPhoto represents a photo from a message attachment in the related channel
@ObjectType()
export class ChannelPhoto {
  @Field(() => ID)
  id!: string;

  @Field()
  imageUrl!: string;

  @Field()
  thumbnailUrl!: string;

  @Field(() => User)
  uploadedBy!: User;

  @Field()
  uploadedAt!: Date;

  @Field({ nullable: true })
  mimeType?: string;

  @Field(() => Int, { nullable: true })
  width?: number;

  @Field(() => Int, { nullable: true })
  height?: number;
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

  @Field(() => [ChannelPhoto])
  channelPhotos!: ChannelPhoto[];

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
