/**
 * Expenses Subgraph App Module
 */
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { Reflector } from '@nestjs/core';
import { getAuthContextFromHeaders, RolesGuard } from '@federation/auth';
import { createLoader } from '@federation/dataloaders';
import { createDb } from '@federation/db';
import { ExpenseResolver } from './expense.resolver';
import { Expense, ExpenseAuditLog, ExpenseStatus, ExpenseAction, User, Event } from './entities';

// Database interfaces
interface ExpensesDatabase {
  expenses: any;
  expense_audit_logs: any;
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      context: ({ req }: { req: any }) => {
        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        const db = createDb<ExpensesDatabase>();

        const loaders = {
          expensesById: createLoader(async (ids: readonly string[]) => {
            const rows = await db
              .selectFrom('expenses')
              .selectAll()
              .where('id', 'in', ids as string[])
              .execute();
            return ids.map(id => {
              const row = rows.find((e: any) => e.id === id);
              if (!row) return new Error(`Expense not found: ${id}`);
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
            });
          }),

          auditLogsByExpenseId: createLoader(async (expenseIds: readonly string[]) => {
            const rows = await db
              .selectFrom('expense_audit_logs')
              .selectAll()
              .where('expense_id', 'in', expenseIds as string[])
              .orderBy('performed_at', 'desc')
              .execute();
            return expenseIds.map(expenseId =>
              rows
                .filter((l: any) => l.expense_id === expenseId)
                .map((l: any) => ({
                  id: l.id,
                  expense: { id: l.expense_id } as Expense,
                  action: l.action as ExpenseAction,
                  performedBy: { id: l.performed_by_id } as User,
                  previousStatus: l.previous_status as ExpenseStatus | undefined,
                  newStatus: l.new_status as ExpenseStatus,
                  comment: l.comment || undefined,
                  performedAt: l.performed_at,
                } as ExpenseAuditLog))
            );
          }),
        };

        return { auth, loaders, db };
      },
    }),
  ],
  providers: [
    ExpenseResolver,
    Reflector,
    RolesGuard,
  ],
})
export class AppModule {}
