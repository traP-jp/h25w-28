export type ChannelNode = {
  id: string;
  name: string;
  path: string;
  description?: string;
  children?: ChannelNode[];
};

export type FlatChannel = ChannelNode & {
  depth: number;
  normalizedPath: string;
  parentId?: string;
  hasChildren: boolean;
};

export type Attachment = {
  id: string;
  label?: string;
  thumbnailUrl: string;
  imageUrl?: string;
  imageKey?: string;
  mimeType?: string;
  fileSize?: number;
};

export type MessageAuthor = {
  id: string;
  username: string;
  displayName?: string | null;
};

export type Message = {
  id: string;
  content: string;
  createdAt: string;
  author: MessageAuthor;
  attachments?: Attachment[];
  isThreadRoot: boolean;
  threadReplyCount: number;
};
