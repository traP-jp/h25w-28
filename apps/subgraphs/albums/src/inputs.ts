/**
 * GraphQL Input Types for Album mutations
 */
import { Field, InputType, ID } from '@nestjs/graphql';

@InputType()
export class CreateAlbumInput {
  @Field(() => ID)
  eventId!: string;

  @Field({ nullable: true })
  title?: string;

  @Field({ nullable: true })
  description?: string;
}

@InputType()
export class UpdateAlbumInput {
  @Field({ nullable: true })
  title?: string;

  @Field({ nullable: true })
  description?: string;
}

@InputType()
export class GeneratePhotoUploadUrlInput {
  @Field(() => ID)
  albumId!: string;

  @Field()
  filename!: string;

  @Field()
  contentType!: string;
}

@InputType()
export class AddPhotoInput {
  @Field(() => ID)
  albumId!: string;

  @Field()
  imageKey!: string;

  @Field({ nullable: true })
  caption?: string;

  @Field({ nullable: true })
  takenAt?: Date;
}

@InputType()
export class UpdatePhotoInput {
  @Field({ nullable: true })
  caption?: string;

  @Field({ nullable: true })
  takenAt?: Date;
}
