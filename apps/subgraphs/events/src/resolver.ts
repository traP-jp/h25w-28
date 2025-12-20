import { Resolver, Query } from '@nestjs/graphql';

@Resolver()
export class EventsResolver {
  @Query(() => String)
  helloEvents(): string {
    return 'Hello from events subgraph';
  }
}
