/**
 * Expense Resolver for GraphQL Federation
 */
import { Resolver, Query, Mutation, ResolveReference, ResolveField, Parent, Context, Args, ID, ObjectType, Field } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AuthContext, RequireRoles, RolesGuard } from '@federation/auth';
import { createUploadUrl, generateDownloadUrl } from '@federation/s3';
import DataLoader from 'dataloader';
import {
  Expense,
  ExpenseAuditLog,
  ExpenseStatus,
  ExpenseAction,
  User,
  Event,
} from './entities';
import { CreateExpenseInput, UpdateExpenseInput, GenerateReceiptUploadUrlInput } from './inputs';

interface GraphQLContext {
  auth: AuthContext;
  loaders: {
    expensesById: DataLoader<string, Expense>;
    auditLogsByExpenseId: DataLoader<string, ExpenseAuditLog[]>;
  };
  db: any;
}

@ObjectType()
class ReceiptUploadUrlResult {
  @Field()
  uploadUrl!: string;

  @Field()
  objectKey!: string;
}

@Resolver(() => Expense)
export class ExpenseResolver {
  @Query(() => [Expense])
  async expenses(@Context() context: GraphQLContext): Promise<Expense[]> {
    const { db } = context;
    const rows = await db.selectFrom('expenses').selectAll().execute();
    return rows.map(this.mapExpenseRow);
  }

  @Query(() => [Expense])
  async myExpenses(@Context() context: GraphQLContext): Promise<Expense[]> {
    const { auth, db } = context;
    if (!auth.userId) return [];

    const rows = await db
      .selectFrom('expenses')
      .where('submitted_by_id', '=', auth.userId)
      .selectAll()
      .execute();
    return rows.map(this.mapExpenseRow);
  }

  @Query(() => [Expense])
  @UseGuards(RolesGuard)
  @RequireRoles('accountant')
  async pendingExpenses(@Context() context: GraphQLContext): Promise<Expense[]> {
    const { db } = context;
    const rows = await db
      .selectFrom('expenses')
      .where('status', '=', ExpenseStatus.PENDING)
      .selectAll()
      .execute();
    return rows.map(this.mapExpenseRow);
  }

  @Query(() => Expense, { nullable: true })
  async expense(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Expense | null> {
    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  async createExpense(
    @Args('input') input: CreateExpenseInput,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const id = crypto.randomUUID();
    const now = new Date();

    await db
      .insertInto('expenses')
      .values({
        id,
        event_id: input.eventId || null,
        title: input.title,
        description: input.description || null,
        amount: input.amount,
        receipt_image_key: input.receiptImageKey || null,
        status: ExpenseStatus.DRAFT,
        submitted_by_id: auth.userId,
        submitted_at: now,
        created_at: now,
        updated_at: now,
      })
      .execute();

    // Create audit log
    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.CREATED,
      performedById: auth.userId,
      newStatus: ExpenseStatus.DRAFT,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  async updateExpense(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateExpenseInput,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const expense = await db
      .selectFrom('expenses')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    if (!expense) {
      throw new Error('Expense not found');
    }

    if (expense.submitted_by_id !== auth.userId) {
      throw new Error('Not authorized');
    }

    if (expense.status !== ExpenseStatus.DRAFT && expense.status !== ExpenseStatus.REJECTED) {
      throw new Error('Can only update draft or rejected expenses');
    }

    const updateData: Record<string, any> = { updated_at: new Date() };
    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.amount !== undefined) updateData.amount = input.amount;
    if (input.receiptImageKey !== undefined) updateData.receipt_image_key = input.receiptImageKey;

    await db.updateTable('expenses').set(updateData).where('id', '=', id).execute();

    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.UPDATED,
      performedById: auth.userId,
      previousStatus: expense.status,
      newStatus: expense.status,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  async submitExpense(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const expense = await db
      .selectFrom('expenses')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    if (!expense || expense.submitted_by_id !== auth.userId) {
      throw new Error('Not authorized');
    }

    if (expense.status !== ExpenseStatus.DRAFT && expense.status !== ExpenseStatus.REJECTED) {
      throw new Error('Can only submit draft or rejected expenses');
    }

    const previousStatus = expense.status;
    await db
      .updateTable('expenses')
      .set({ status: ExpenseStatus.PENDING, updated_at: new Date() })
      .where('id', '=', id)
      .execute();

    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.SUBMITTED,
      performedById: auth.userId,
      previousStatus,
      newStatus: ExpenseStatus.PENDING,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  async withdrawExpense(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const expense = await db
      .selectFrom('expenses')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    if (!expense || expense.submitted_by_id !== auth.userId) {
      throw new Error('Not authorized');
    }

    if (expense.status !== ExpenseStatus.PENDING) {
      throw new Error('Can only withdraw pending expenses');
    }

    const previousStatus = expense.status;
    await db
      .updateTable('expenses')
      .set({ status: ExpenseStatus.WITHDRAWN, updated_at: new Date() })
      .where('id', '=', id)
      .execute();

    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.WITHDRAWN,
      performedById: auth.userId,
      previousStatus,
      newStatus: ExpenseStatus.WITHDRAWN,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  @UseGuards(RolesGuard)
  @RequireRoles('accountant')
  async approveExpense(
    @Args('id', { type: () => ID }) id: string,
    @Args('comment', { type: () => String, nullable: true }) comment: string | undefined,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;

    const expense = await db
      .selectFrom('expenses')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    if (!expense) {
      throw new Error('Expense not found');
    }

    if (expense.status !== ExpenseStatus.PENDING) {
      throw new Error('Can only approve pending expenses');
    }

    const previousStatus = expense.status;
    await db
      .updateTable('expenses')
      .set({ status: ExpenseStatus.APPROVED, updated_at: new Date() })
      .where('id', '=', id)
      .execute();

    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.APPROVED,
      performedById: auth.userId,
      previousStatus,
      newStatus: ExpenseStatus.APPROVED,
      comment,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  @UseGuards(RolesGuard)
  @RequireRoles('accountant')
  async rejectExpense(
    @Args('id', { type: () => ID }) id: string,
    @Args('comment') comment: string,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;

    const expense = await db
      .selectFrom('expenses')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    if (!expense) {
      throw new Error('Expense not found');
    }

    if (expense.status !== ExpenseStatus.PENDING) {
      throw new Error('Can only reject pending expenses');
    }

    const previousStatus = expense.status;
    await db
      .updateTable('expenses')
      .set({ status: ExpenseStatus.REJECTED, updated_at: new Date() })
      .where('id', '=', id)
      .execute();

    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.REJECTED,
      performedById: auth.userId,
      previousStatus,
      newStatus: ExpenseStatus.REJECTED,
      comment,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => Expense)
  @UseGuards(RolesGuard)
  @RequireRoles('accountant')
  async markReimbursed(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    const { auth, db } = context;

    const expense = await db
      .selectFrom('expenses')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    if (!expense) {
      throw new Error('Expense not found');
    }

    if (expense.status !== ExpenseStatus.APPROVED) {
      throw new Error('Can only mark approved expenses as reimbursed');
    }

    const previousStatus = expense.status;
    await db
      .updateTable('expenses')
      .set({ status: ExpenseStatus.REIMBURSED, updated_at: new Date() })
      .where('id', '=', id)
      .execute();

    await this.createAuditLog(db, {
      expenseId: id,
      action: ExpenseAction.REIMBURSED,
      performedById: auth.userId,
      previousStatus,
      newStatus: ExpenseStatus.REIMBURSED,
    });

    return context.loaders.expensesById.load(id);
  }

  @Mutation(() => ReceiptUploadUrlResult)
  async generateReceiptUploadUrl(
    @Args('input') input: GenerateReceiptUploadUrlInput,
    @Context() context: GraphQLContext
  ): Promise<{ uploadUrl: string; objectKey: string }> {
    const { auth } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const result = await createUploadUrl({
      type: 'receipt',
      referenceId: auth.userId,
      filename: input.filename,
      contentType: input.contentType,
    });

    return result;
  }

  @ResolveReference()
  async resolveReference(
    reference: { id: string },
    @Context() context: GraphQLContext
  ): Promise<Expense> {
    return context.loaders.expensesById.load(reference.id);
  }

  @ResolveField(() => Event, { nullable: true })
  event(@Parent() expense: Expense & { eventId?: string }): Event | null {
    const eventId = expense.eventId || expense.event?.id;
    return eventId ? { id: eventId } as Event : null;
  }

  @ResolveField(() => User)
  submittedBy(@Parent() expense: Expense & { submittedById?: string }): User {
    return { id: expense.submittedById || expense.submittedBy?.id } as User;
  }

  @ResolveField(() => String, { nullable: true })
  async receiptImageUrl(@Parent() expense: Expense): Promise<string | null> {
    if (!expense.receiptImageKey) return null;
    return generateDownloadUrl({ key: expense.receiptImageKey });
  }

  @ResolveField(() => [ExpenseAuditLog])
  async auditLogs(
    @Parent() expense: Expense,
    @Context() context: GraphQLContext
  ): Promise<ExpenseAuditLog[]> {
    return context.loaders.auditLogsByExpenseId.load(expense.id);
  }

  private async createAuditLog(
    db: any,
    data: {
      expenseId: string;
      action: ExpenseAction;
      performedById: string;
      previousStatus?: ExpenseStatus;
      newStatus: ExpenseStatus;
      comment?: string;
    }
  ): Promise<void> {
    await db
      .insertInto('expense_audit_logs')
      .values({
        id: crypto.randomUUID(),
        expense_id: data.expenseId,
        action: data.action,
        performed_by_id: data.performedById,
        previous_status: data.previousStatus || null,
        new_status: data.newStatus,
        comment: data.comment || null,
        performed_at: new Date(),
      })
      .execute();
  }

  private mapExpenseRow(row: any): Expense {
    return {
      id: row.id,
      eventId: row.event_id,
      title: row.title,
      description: row.description || undefined,
      amount: row.amount,
      receiptImageKey: row.receipt_image_key || undefined,
      status: row.status as ExpenseStatus,
      submittedById: row.submitted_by_id,
      submittedAt: row.submitted_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    } as Expense & { eventId?: string; submittedById: string };
  }
}
