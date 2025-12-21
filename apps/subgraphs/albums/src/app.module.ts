/**
 * Albums Subgraph App Module
 */
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { Reflector } from '@nestjs/core';
import { getAuthContextFromHeaders, RolesGuard } from '@federation/auth';
import { createLoader } from '@federation/dataloaders';
import { createDb } from '@federation/db';
import { generateDownloadUrl } from '@federation/s3';
import { AlbumResolver, PhotoResolver } from './album.resolver';
import { Album, Photo, User, Event } from './entities';

// Database interfaces
interface AlbumsDatabase {
  albums: any;
  photos: any;
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      context: ({ req }: { req: any }) => {
        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        const db = createDb<AlbumsDatabase>();

        const loaders = {
          albumsById: createLoader(async (ids: readonly string[]) => {
            const virtualIds = (ids as string[]).filter((id: string) => id.startsWith('virtual-'));
            const realIds = (ids as string[]).filter((id: string) => !id.startsWith('virtual-'));

            const rows = realIds.length > 0 ? await db
              .selectFrom('albums')
              .selectAll()
              .where('id', 'in', realIds)
              .execute() : [];

            return ids.map((id: string) => {
              if (id.startsWith('virtual-')) {
                return {
                  id,
                  eventId: id.replace('virtual-', ''),
                  title: 'Event Album',
                  createdAt: new Date(),
                  updatedAt: new Date(),
                } as Album & { eventId: string };
              }
              const row = rows.find((a: any) => a.id === id);
              if (!row) return new Error(`Album not found: ${id}`);
              return {
                id: row.id,
                eventId: row.event_id,
                title: row.title || undefined,
                description: row.description || undefined,
                createdAt: row.created_at,
                updatedAt: row.updated_at,
              } as Album & { eventId: string };
            });
          }),

          photosByAlbumId: createLoader(async (albumIds: readonly string[]) => {
            const realIds = (albumIds as string[]).filter((id: string) => !id.startsWith('virtual-'));
            const rows = realIds.length > 0 ? await db
              .selectFrom('photos')
              .selectAll()
              .where('album_id', 'in', realIds)
              .orderBy('uploaded_at', 'desc')
              .execute() : [];
            
            const photosByAlbum = await Promise.all(
              albumIds.map(async (albumId: string) => {
                if (albumId.startsWith('virtual-')) {
                  return [];
                }
                const albumPhotos = rows.filter((p: any) => p.album_id === albumId);
                return Promise.all(
                  albumPhotos.map(async (p: any) => {
                    const [imageUrl, thumbnailUrl] = await Promise.all([
                      generateDownloadUrl({ key: p.image_key }),
                      generateDownloadUrl({ key: p.thumbnail_key }),
                    ]);
                    return {
                      id: p.id,
                      albumId: p.album_id,
                      uploadedById: p.uploaded_by_id,
                      imageKey: p.image_key,
                      imageUrl,
                      thumbnailKey: p.thumbnail_key,
                      thumbnailUrl,
                      caption: p.caption || undefined,
                      takenAt: p.taken_at || undefined,
                      uploadedAt: p.uploaded_at,
                    } as Photo & { albumId: string; uploadedById: string };
                  })
                );
              })
            );
            return photosByAlbum;
          }),

          photoCountByAlbumId: createLoader(async (albumIds: readonly string[]) => {
            const realIds = (albumIds as string[]).filter((id: string) => !id.startsWith('virtual-'));
            const results = realIds.length > 0 ? await db
              .selectFrom('photos')
              .select(['album_id', db.fn.count('id').as('count')])
              .where('album_id', 'in', realIds)
              .groupBy('album_id')
              .execute() : [];
            
            return albumIds.map((albumId: string) => {
              if (albumId.startsWith('virtual-')) {
                return 0;
              }
              const result = results.find((r: any) => r.album_id === albumId);
              return result ? Number(result.count) : 0;
            });
          }),
        };

        return { auth, loaders, db };
      },
    }),
  ],
  providers: [
    AlbumResolver,
    PhotoResolver,
    Reflector,
    RolesGuard,
  ],
})
export class AppModule {}
