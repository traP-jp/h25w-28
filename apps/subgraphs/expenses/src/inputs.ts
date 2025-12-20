/**
 * GraphQL Input Types for Expense mutations
 */
import { Field, InputType, ID } from '@nestjs/graphql';

@InputType()
export class CreateExpenseInput {
  @Field(() => ID, { nullable: true })
  eventId?: string;

  @Field()
  title!: string;

  @Field({ nullable: true })
  description?: string;

  @Field()
  amount!: number;

  @Field({ nullable: true })
  receiptImageKey?: string;
}

@InputType()
export class UpdateExpenseInput {
  @Field({ nullable: true })
  title?: string;

  @Field({ nullable: true })
  description?: string;

  @Field({ nullable: true })
  amount?: number;

  @Field({ nullable: true })
  receiptImageKey?: string;
}

@InputType()
export class GenerateReceiptUploadUrlInput {
  @Field()
  filename!: string;

  @Field()
  contentType!: string;
}
