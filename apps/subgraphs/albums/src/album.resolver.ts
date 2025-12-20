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
    return rows.map(this.mapAlbumRow);
  }

  @Query(() => Album, { nullable: true })
  async album(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Album | null> {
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
    return row ? this.mapAlbumRow(row) : null;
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
    @Context() context: GraphQLContext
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
    @Parent() album: Album,
    @Context() context: GraphQLContext
  ): Promise<number> {
    return context.loaders.photoCountByAlbumId.load(album.id);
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
