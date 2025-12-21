/**
 * Album Resolver for GraphQL Federation
 */
import { Resolver, Query, Mutation, ResolveReference, ResolveField, Parent, Context, Args, ID } from '@nestjs/graphql';
import { AuthContext } from '@federation/auth';
import { createUploadUrl, generateDownloadUrl, processUploadedImage } from '@federation/s3';
import DataLoader from 'dataloader';
import { Album, Photo, User, Event, PhotoUploadUrlResult } from './entities';
import {
  CreateAlbumInput,
  UpdateAlbumInput,
  GeneratePhotoUploadUrlInput,
  AddPhotoInput,
  UpdatePhotoInput
} from './inputs';

interface GraphQLContext {
  auth: AuthContext;
  loaders: {
    albumsById: DataLoader<string, Album>;
    photosByAlbumId: DataLoader<string, Photo[]>;
    photoCountByAlbumId: DataLoader<string, number>;
  };
  db: any;
}

@Resolver(() => Album)
export class AlbumResolver {
  @Query(() => [Album])
  async albums(@Context() context: GraphQLContext): Promise<Album[]> {
    const { db } = context;
    const rows = await db.selectFrom('albums').selectAll().execute();
    const dbAlbums = rows.map((row: any) => this.mapAlbumRow(row));

    // Get all events to find those with related channels but no albums
    const events = await this.getAllEvents();
    const albumEventIds = new Set(dbAlbums.map((a: Album & { eventId: string }) => a.eventId));

    const virtualAlbums = events
      .filter((e: any) => e.relatedChannelId && !albumEventIds.has(e.id))
      .map((e: any) => ({
        id: `virtual-${e.id}`,
        eventId: e.id,
        relatedChannelId: e.relatedChannelId,
        title: `${e.title} Album`,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

    return [...dbAlbums, ...virtualAlbums] as Album[];
  }

  @Query(() => Album, { nullable: true })
  async album(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Album | null> {
    if (id.startsWith('virtual-')) {
      const eventId = id.replace('virtual-', '');
      const event = await this.getEvent(eventId);
      if (event && event.relatedChannelId) {
        return {
          id: id,
          eventId: eventId,
          relatedChannelId: event.relatedChannelId,
          title: `${event.title} Album`,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as any;
      }
      return null;
    }
    return context.loaders.albumsById.load(id);
  }

  @Query(() => Album, { nullable: true })
  async albumByEvent(
    @Args('eventId', { type: () => ID }) eventId: string,
    @Context() context: GraphQLContext
  ): Promise<Album | null> {
    const { db } = context;
    const row = await db
      .selectFrom('albums')
      .where('event_id', '=', eventId)
      .selectAll()
      .executeTakeFirst();
    
    if (row) {
      return this.mapAlbumRow(row);
    }

    // Try virtual album
    const event = await this.getEvent(eventId);
    if (event && event.relatedChannelId) {
      return {
        id: `virtual-${eventId}`,
        eventId: eventId,
        relatedChannelId: event.relatedChannelId,
        title: `${event.title} Album`,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any;
    }

    return null;
  }

  @Mutation(() => Album)
  async createAlbum(
    @Args('input') input: CreateAlbumInput,
    @Context() context: GraphQLContext
  ): Promise<Album> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const id = crypto.randomUUID();
    const now = new Date();

    await db
      .insertInto('albums')
      .values({
        id,
        event_id: input.eventId,
        title: input.title || null,
        description: input.description || null,
        created_at: now,
        updated_at: now,
      })
      .execute();

    return context.loaders.albumsById.load(id);
  }

  @Mutation(() => Album)
  async updateAlbum(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateAlbumInput,
    @Context() context: GraphQLContext
  ): Promise<Album> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const updateData: Record<string, any> = { updated_at: new Date() };
    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;

    await db.updateTable('albums').set(updateData).where('id', '=', id).execute();

    return context.loaders.albumsById.load(id);
  }

  @Mutation(() => PhotoUploadUrlResult)
  async generatePhotoUploadUrl(
    @Args('input') input: GeneratePhotoUploadUrlInput,
    @Context() context: GraphQLContext
  ): Promise<PhotoUploadUrlResult> {
    const { auth } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const result = await createUploadUrl({
      type: 'album_photo',
      referenceId: input.albumId,
      filename: input.filename,
      contentType: input.contentType,
    });

    return result;
  }

  @Mutation(() => Photo)
  async addPhoto(
    @Args('input') input: AddPhotoInput,
    @Context() context: GraphQLContext
  ): Promise<Photo> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Generate thumbnail
    const { thumbnailKey } = await processUploadedImage(input.imageKey);

    const id = crypto.randomUUID();
    const now = new Date();

    await db
      .insertInto('photos')
      .values({
        id,
        album_id: input.albumId,
        uploaded_by_id: auth.userId,
        image_key: input.imageKey,
        thumbnail_key: thumbnailKey,
        caption: input.caption || null,
        taken_at: input.takenAt || null,
        uploaded_at: now,
      })
      .execute();

    const row = await db
      .selectFrom('photos')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    return this.mapPhotoRow(row);
  }

  @Mutation(() => Photo)
  async updatePhoto(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdatePhotoInput,
    @Context() context: GraphQLContext
  ): Promise<Photo> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const updateData: Record<string, any> = {};
    if (input.caption !== undefined) updateData.caption = input.caption;
    if (input.takenAt !== undefined) updateData.taken_at = input.takenAt;

    if (Object.keys(updateData).length > 0) {
      await db.updateTable('photos').set(updateData).where('id', '=', id).execute();
    }

    const row = await db
      .selectFrom('photos')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    return this.mapPhotoRow(row);
  }

  @Mutation(() => Boolean)
  async deletePhoto(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<boolean> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // TODO: Also delete from S3
    await db.deleteFrom('photos').where('id', '=', id).execute();
    return true;
  }

  @ResolveReference()
  async resolveReference(
    reference: { id: string },
    context: GraphQLContext
  ): Promise<Album> {
    return context.loaders.albumsById.load(reference.id);
  }

  @ResolveField(() => Event)
  event(@Parent() album: Album & { eventId?: string }): Event {
    return { id: album.eventId || album.event?.id } as Event;
  }

  @ResolveField(() => [Photo])
  async photos(
    @Parent() album: Album,
    @Context() context: GraphQLContext
  ): Promise<Photo[]> {
    return context.loaders.photosByAlbumId.load(album.id);
  }

  @ResolveField(() => Number)
  async photoCount(
    @Parent() album: Album & { eventId?: string },
    @Context() context: GraphQLContext
  ): Promise<number> {
    const dbCount = album.id.startsWith('virtual-') 
      ? 0 
      : await context.loaders.photoCountByAlbumId.load(album.id);
    
    const channelPhotos = await this.channelPhotos(album, context);
    return dbCount + channelPhotos.length;
  }

  @ResolveField('channelPhotos')
  async channelPhotos(
    @Parent() album: Album & { eventId?: string; relatedChannelId?: string },
    @Context() context: GraphQLContext
  ): Promise<any[]> {
    const eventId = album.eventId || album.event?.id;
    if (!eventId) {
      return [];
    }

    // Use a simple cache to avoid redundant fetches within the same request
    const cacheKey = `channelPhotos-${eventId}`;
    const cached = (context as any)[cacheKey];
    if (cached) return cached;

    let channelId = album.relatedChannelId;

    if (!channelId) {
      // Fetch event.relatedChannelId from events subgraph
      const eventsEndpoint = process.env['EVENTS_ENDPOINT'] || 'http://localhost:4004/graphql';
      const eventQuery = `
        query GetEventChannel($id: ID!) {
          event(id: $id) {
            relatedChannelId
          }
        }
      `;

      try {
        const eventRes = await fetch(eventsEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: eventQuery, variables: { id: eventId } }),
        });
        const eventData = await eventRes.json() as any;
        
        if (eventData.errors) {
          console.error(`[AlbumResolver] Event subgraph errors for event ${eventId}:`, JSON.stringify(eventData.errors));
        }

        channelId = eventData?.data?.event?.relatedChannelId;
      } catch (e) {
        console.error(`[AlbumResolver] Failed to fetch event for ${eventId}:`, e);
      }
    }

    console.log(`[AlbumResolver] Event ${eventId} is linked to channel: ${channelId}`);

    if (!channelId) {
      return (context as any)[cacheKey] = [];
    }

    // Fetch channel attachments from messages subgraph
    const messagesEndpoint = process.env['MESSAGES_ENDPOINT'] || 'http://localhost:4007/graphql';
    const attachmentsQuery = `
      query GetChannelAttachments($channelId: ID!) {
        channelAttachments(channelId: $channelId) {
          id
          authorId
          imageUrl
          thumbnailUrl
          mimeType
          width
          height
          uploadedAt
        }
      }
    `;

    try {
      const attachmentsRes = await fetch(messagesEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: attachmentsQuery, variables: { channelId } }),
      });
      const attachmentsData = await attachmentsRes.json() as any;

      if (attachmentsData.errors) {
        console.error(`[AlbumResolver] Message subgraph errors for channel ${channelId}:`, JSON.stringify(attachmentsData.errors));
      }

      const attachments = attachmentsData?.data?.channelAttachments || [];
      console.log(`[AlbumResolver] Found ${attachments.length} channel photos for channel ${channelId}`);

      // Map to ChannelPhoto type
      const mapped = attachments.map((a: any) => ({
        id: a.id,
        imageUrl: a.imageUrl,
        thumbnailUrl: a.thumbnailUrl,
        uploadedBy: { id: a.authorId || 'unknown' },
        uploadedAt: new Date(a.uploadedAt),
        mimeType: a.mimeType,
        width: a.width,
        height: a.height,
      }));

      return (context as any)[cacheKey] = mapped;
    } catch (error) {
      console.error('[AlbumResolver] Failed to fetch channel photos:', error);
      return (context as any)[cacheKey] = [];
    }
  }


  private mapAlbumRow(row: any): Album & { eventId: string } {
    return {
      id: row.id,
      eventId: row.event_id,
      title: row.title || undefined,
      description: row.description || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    } as Album & { eventId: string };
  }

  private async getEvent(eventId: string): Promise<any> {
    const eventsEndpoint = process.env['EVENTS_ENDPOINT'] || 'http://localhost:4004/graphql';
    const eventQuery = `
      query GetEvent($id: ID!) {
        event(id: $id) {
          id
          title
          relatedChannelId
        }
      }
    `;

    try {
      const res = await fetch(eventsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: eventQuery, variables: { id: eventId } }),
      });
      const data = await res.json() as any;
      return data?.data?.event;
    } catch (e) {
      console.error('Failed to fetch event:', e);
      return null;
    }
  }

  private async getAllEvents(): Promise<any[]> {
    const eventsEndpoint = process.env['EVENTS_ENDPOINT'] || 'http://localhost:4004/graphql';
    const eventsQuery = `
      query GetAllEvents {
        events {
          id
          title
          relatedChannelId
        }
      }
    `;

    try {
      const res = await fetch(eventsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: eventsQuery }),
      });
      const data = await res.json() as any;
      return data?.data?.events || [];
    } catch (e) {
      console.error('Failed to fetch events:', e);
      return [];
    }
  }

  private async mapPhotoRow(row: any): Promise<Photo> {
    const [imageUrl, thumbnailUrl] = await Promise.all([
      generateDownloadUrl({ key: row.image_key }),
      generateDownloadUrl({ key: row.thumbnail_key }),
    ]);

    return {
      id: row.id,
      albumId: row.album_id,
      uploadedById: row.uploaded_by_id,
      imageKey: row.image_key,
      imageUrl,
      thumbnailKey: row.thumbnail_key,
      thumbnailUrl,
      caption: row.caption || undefined,
      takenAt: row.taken_at || undefined,
      uploadedAt: row.uploaded_at,
    } as Photo & { albumId: string; uploadedById: string };
  }
}

@Resolver(() => Photo)
export class PhotoResolver {
  @ResolveField(() => Album)
  album(@Parent() photo: Photo & { albumId?: string }): Album {
    return { id: photo.albumId || photo.album?.id } as Album;
  }

  @ResolveField(() => User)
  uploadedBy(@Parent() photo: Photo & { uploadedById?: string }): User {
    return { id: photo.uploadedById || photo.uploadedBy?.id } as User;
  }
}
