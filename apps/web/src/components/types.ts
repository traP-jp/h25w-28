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
  label: string;
  thumbnailUrl: string;
};

export type Message = {
  id: string;
  channelPath: string;
  author: string;
  content: string;
  createdAt: string;
  attachments?: Attachment[];
};
