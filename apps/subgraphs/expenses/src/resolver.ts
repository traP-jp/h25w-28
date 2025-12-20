import { Resolver, Query } from '@nestjs/graphql';

@Resolver()
export class ExpensesResolver {
  @Query(() => String)
  helloExpenses(): string {
    return 'Hello from expenses subgraph';
  }
}
