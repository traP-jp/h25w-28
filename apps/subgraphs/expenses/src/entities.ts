/**
 * Expense Entities for GraphQL Federation
 */
import { Directive, Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';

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

// Expense Status
export enum ExpenseStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
  REIMBURSED = 'REIMBURSED',
}

registerEnumType(ExpenseStatus, {
  name: 'ExpenseStatus',
  description: 'Status of an expense',
});

export enum ExpenseAction {
  CREATED = 'CREATED',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
  REIMBURSED = 'REIMBURSED',
  UPDATED = 'UPDATED',
}

registerEnumType(ExpenseAction, {
  name: 'ExpenseAction',
  description: 'Action taken on an expense',
});

// Main Expense Entity
@ObjectType()
@Directive('@key(fields: "id")')
export class Expense {
  @Field(() => ID)
  id!: string;

  @Field(() => Event, { nullable: true })
  event?: Event;

  @Field()
  title!: string;

  @Field({ nullable: true })
  description?: string;

  @Field()
  amount!: number;

  @Field({ nullable: true })
  receiptImageKey?: string;

  @Field({ nullable: true })
  receiptImageUrl?: string;

  @Field(() => ExpenseStatus)
  status!: ExpenseStatus;

  @Field(() => User)
  submittedBy!: User;

  @Field()
  submittedAt!: Date;

  @Field(() => [ExpenseAuditLog])
  auditLogs!: ExpenseAuditLog[];

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType()
export class ExpenseAuditLog {
  @Field(() => ID)
  id!: string;

  @Field(() => Expense)
  expense!: Expense;

  @Field(() => ExpenseAction)
  action!: ExpenseAction;

  @Field(() => User)
  performedBy!: User;

  @Field(() => ExpenseStatus, { nullable: true })
  previousStatus?: ExpenseStatus;

  @Field(() => ExpenseStatus)
  newStatus!: ExpenseStatus;

  @Field({ nullable: true })
  comment?: string;

  @Field()
  performedAt!: Date;
}
