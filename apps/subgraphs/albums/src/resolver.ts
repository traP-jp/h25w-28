import { Resolver, Query } from '@nestjs/graphql';

@Resolver()
export class AlbumsResolver {
  @Query(() => String)
  helloAlbums(): string {
    return 'Hello from albums subgraph';
  }
}
