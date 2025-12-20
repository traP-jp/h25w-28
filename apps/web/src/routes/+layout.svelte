<script lang="ts">
  import '../app.css';
  import { page } from '$app/stores';
  import ChannelList from '../components/ChannelList.svelte';
  import ChannelTimeline from '../components/ChannelTimeline.svelte';
  import type { ChannelNode, FlatChannel, Message } from '../components/types';

  const quickLinks = [
    { name: 'Dashboard', path: '/' },
    { name: 'Events', path: '/events' },
    { name: 'Groups', path: '/groups' },
    { name: 'Expenses', path: '/expenses' },
    { name: 'Albums', path: '/albums' },
  ];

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
    parentId?: string,
  ): FlatChannel[] => {
    return nodes.reduce<FlatChannel[]>((acc, node) => {
      const normalizedPath = normalizePath(node.path);
      const entry: FlatChannel = {
        ...node,
        depth,
        normalizedPath,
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

  const flatChannels = flattenChannels(channelTree);
  const channelByPath = new Map(
    flatChannels.map((channel) => [channel.normalizedPath, channel]),
  );
  const channels = flatChannels;

  const allMessages: Message[] = [
    {
      id: 'msg-01',
      channelPath: '/channels/general',
      author: 'Maya',
      content:
        'Welcome to Proxima! Please keep this space for high level updates.',
      createdAt: '2025-12-20T08:30:00Z',
    },
    {
      id: 'msg-02',
      channelPath: '/channels/general/engineering/backend',
      author: 'Koji',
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
      author: 'Sora',
      content: 'API design doc is in the thread. Please add comments by EOD.',
      createdAt: '2025-12-21T04:15:00Z',
    },
    {
      id: 'msg-04',
      channelPath:
        '/channels/general/engineering/backend/api-design/graphql-spec',
      author: 'Rina',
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
      author: 'Yui',
      content: 'Checkout the new thread for the photosharing pilot.',
      createdAt: '2025-12-21T09:10:00Z',
    },
  ];

  let sidebarOpen = false;
  let currentPath = '/';
  let activeChannel: FlatChannel | undefined;
  let isChannelPath = false;
  let activeMessages: Message[] = [];

  $: currentPath = normalizePath($page.url.pathname);
  $: activeChannel = channelByPath.get(currentPath);
  $: isChannelPath = activeChannel !== undefined;
  $: activeMessages = allMessages
    .filter((message) => message.channelPath === activeChannel?.path)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
</script>

<div class="min-h-screen bg-gray-50">
  <nav class="border-b border-gray-200 bg-white">
    <div
      class="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-gray-300 hover:bg-gray-50 lg:hidden"
          aria-label="Open channel navigation"
          on:click={() => (sidebarOpen = true)}
        >
          <svg
            class="h-5 w-5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M4 7h16M4 12h16M4 17h16"
            />
          </svg>
        </button>
        <span class="text-xl font-bold text-indigo-600">Proxima</span>
        <span class="text-sm text-gray-500">Text SNS</span>
      </div>
      <p
        class="hidden text-xs uppercase tracking-widest text-gray-400 lg:block"
      >
        Channels keep URLs
      </p>
    </div>
  </nav>

  {#if sidebarOpen}
    <div
      class="fixed inset-0 z-20 bg-black/40 lg:hidden"
      on:click={() => (sidebarOpen = false)}
      aria-hidden="true"
    ></div>
  {/if}

  <div class="relative mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-8">
    <aside
      class={`fixed inset-y-0 left-0 z-30 w-full max-w-xs border-r border-gray-200 bg-white p-4 transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 lg:w-72 lg:border-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      aria-label="Channel navigation"
    >
      <div class="flex h-full flex-col gap-4">
        <div class="flex items-center justify-between lg:hidden">
          <span class="text-sm font-semibold text-gray-700">Channels</span>
          <button
            type="button"
            class="text-gray-500 hover:text-gray-700"
            on:click={() => (sidebarOpen = false)}
            aria-label="Close channel navigation"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <section
          class="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
        >
          <p
            class="text-xs font-semibold uppercase tracking-wide text-gray-500"
          >
            Quick navigation
          </p>
          <div class="mt-3 grid gap-2">
            {#each quickLinks as link}
              <a
                href={link.path}
                class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 hover:text-gray-900"
              >
                {link.name}
              </a>
            {/each}
          </div>
        </section>
        <ChannelList {channels} {currentPath} />
      </div>
    </aside>

    <div class="flex flex-1 flex-col gap-6 lg:ml-[18rem]">
      {#if isChannelPath}
        <ChannelTimeline channel={activeChannel} messages={activeMessages} />
      {:else}
        <main class="flex-1">
          <slot />
        </main>
      {/if}
    </div>
  </div>
</div>
