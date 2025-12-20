import { ColumnType, Generated } from 'kysely';

export type Timestamp = ColumnType<Date, Date | string | undefined, Date | string | undefined>;

export interface MessagesDatabase {
  channels: ChannelsTable;
  messages: MessagesTable;
  message_attachments: MessageAttachmentsTable;
  deleted_messages: DeletedMessagesTable;
  deleted_message_attachments: DeletedMessageAttachmentsTable;
  archived_channels: ArchivedChannelsTable;
  message_edits: MessageEditsTable;
}

export interface ChannelsTable {
  id: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  depth: number;
  path: string;
  created_by_id: string;
  created_at: Timestamp;
  updated_at: Timestamp;
  is_archived: Generated<number>;
  archived_at: Timestamp | null;
}

export interface MessagesTable {
  id: string;
  channel_id: string;
  parent_message_id: string | null;
  author_id: string;
  content: string;
  is_edited: Generated<number>;
  is_tombstone: Generated<number>;
  edited_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface MessageAttachmentsTable {
  id: string;
  message_id: string;
  image_key: string;
  thumbnail_key: string;
  width: number | null;
  height: number | null;
  mime_type: string;
  file_size: number;
  geohash: string | null;
  uploaded_at: Timestamp;
}

export interface DeletedMessagesTable {
  id: string;
  channel_id: string;
  parent_message_id: string | null;
  author_id: string;
  content: string;
  was_edited: number;
  created_at: Timestamp;
  deleted_at: Timestamp;
  deleted_by_id: string;
}

export interface DeletedMessageAttachmentsTable {
  id: string;
  message_id: string;
  image_key: string;
  thumbnail_key: string;
  geohash: string | null;
  deleted_at: Timestamp;
}

export interface ArchivedChannelsTable {
  id: string;
  name: string;
  description: string | null;
  parent_id: string | null;
  depth: number;
  path: string;
  created_by_id: string;
  created_at: Timestamp;
  archived_at: Timestamp;
  archived_by_id: string;
}

export interface MessageEditsTable {
  id: string;
  message_id: string;
  previous_content: string;
  edited_at: Timestamp;
}
