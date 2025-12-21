import type { ChannelNode, FlatChannel, Message } from '../components/types';

const normalizePath = (value: string | undefined): string => {
  if (!value) {
    return '/';
  }
  if (value === '/') {
    return '/';
  }
  return value.endsWith('/') ? value.slice(0, -1) : value;
};

const channelTree: ChannelNode[] = [
  {
    id: 'general',
    name: 'general',
    path: '/channels/general',
    description: 'Announcements that every contributor should read',
    children: [
      {
        id: 'general-engineering',
        name: 'engineering',
        path: '/channels/general/engineering',
        description: 'Roadmaps, RFCs, and team syncs',
        children: [
          {
            id: 'general-engineering-backend',
            name: 'backend',
            path: '/channels/general/engineering/backend',
            description: 'API, data, infra coordination',
            children: [
              {
                id: 'general-engineering-backend-api',
                name: 'api-design',
                path: '/channels/general/engineering/backend/api-design',
                description: 'Schema reviews and contract design',
                children: [
                  {
                    id: 'general-engineering-backend-api-graphql',
                    name: 'graphql-spec',
                    path: '/channels/general/engineering/backend/api-design/graphql-spec',
                    description: 'GraphQL schema and federation models',
                  },
                ],
              },
              {
                id: 'general-engineering-backend-database',
                name: 'database',
                path: '/channels/general/engineering/backend/database',
                description: 'Postgres, indexing, migration notes',
              },
            ],
          },
          {
            id: 'general-engineering-frontend',
            name: 'frontend',
            path: '/channels/general/engineering/frontend',
            description: 'Client-side UI and experience',
          },
        ],
      },
      {
        id: 'general-marketing',
        name: 'marketing',
        path: '/channels/general/marketing',
        description: 'Campaigns, community, and updates',
      },
    ],
  },
  {
    id: 'projects',
    name: 'projects',
    path: '/channels/projects',
    description: 'Cross-team project rooms',
    children: [
      {
        id: 'projects-vision',
        name: 'vision',
        path: '/channels/projects/vision',
        description: 'Strategy discussions',
      },
      {
        id: 'projects-hackathon',
        name: 'hackathon',
        path: '/channels/projects/hackathon',
        description: 'Iteration logs and demos',
      },
    ],
  },
];

const flattenChannels = (
  nodes: ChannelNode[],
  depth = 0,
  parentId?: string
): FlatChannel[] => {
  return nodes.reduce<FlatChannel[]>((acc, node) => {
    const normalized = normalizePath(node.path);
    const entry: FlatChannel = {
      ...node,
      depth,
      normalizedPath: normalized,
      parentId,
      hasChildren: (node.children?.length ?? 0) > 0,
    };
    acc.push(entry);
    if (node.children?.length) {
      acc.push(...flattenChannels(node.children, depth + 1, node.id));
    }
    return acc;
  }, []);
};

const channels = flattenChannels(channelTree);
const channelByPath = new Map(
  channels.map((channel) => [channel.normalizedPath, channel])
);

const allMessages: (Message & { channelPath: string })[] = [
  {
    id: 'msg-01',
    channelPath: '/channels/general',
    author: { id: 'user-1', username: 'Maya', displayName: 'Maya' },
    content:
      'Welcome to Proxima! Please keep this space for high level updates.',
    createdAt: '2025-12-20T08:30:00Z',
  },
  {
    id: 'msg-02',
    channelPath: '/channels/general/engineering/backend',
    author: { id: 'user-2', username: 'Koji', displayName: 'Koji' },
    content:
      'Backend retro tomorrow.\nUpdate: we will keep the GraphQL schema stable for the next two weeks.',
    createdAt: '2025-12-20T11:45:00Z',
    attachments: [
      {
        id: 'att-01',
        label: 'schema-review.png',
        thumbnailUrl:
          'https://images.unsplash.com/photo-1521600253281-4c68b1d62fe2?auto=format&fit=crop&w=200&q=60',
      },
    ],
  },
  {
    id: 'msg-03',
    channelPath: '/channels/general/engineering/backend/api-design',
    author: { id: 'user-3', username: 'Sora', displayName: 'Sora' },
    content: 'API design doc is in the thread. Please add comments by EOD.',
    createdAt: '2025-12-21T04:15:00Z',
  },
  {
    id: 'msg-04',
    channelPath:
      '/channels/general/engineering/backend/api-design/graphql-spec',
    author: { id: 'user-4', username: 'Rina', displayName: 'Rina' },
    content:
      'Federation key strategy proposal attached. Geo data will be stored via Geohash 7.',
    createdAt: '2025-12-21T06:40:00Z',
    attachments: [
      {
        id: 'att-02',
        label: 'geohash.png',
        thumbnailUrl:
          'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=200&q=60',
      },
    ],
  },
  {
    id: 'msg-05',
    channelPath: '/channels/projects/hackathon',
    author: { id: 'user-5', username: 'Yui', displayName: 'Yui' },
    content: 'Checkout the new thread for the photosharing pilot.',
    createdAt: '2025-12-21T09:10:00Z',
  },
];

const getMessagesForChannel = (path: string) =>
  allMessages
    .filter((message) => message.channelPath === path)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

export {
  normalizePath,
  channels,
  channelByPath,
  allMessages,
  getMessagesForChannel,
};
