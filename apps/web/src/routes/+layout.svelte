<script lang="ts">
  import '../app.css';
  import { page } from '$app/stores';

  type ChannelNode = {
    id: string;
    name: string;
    path: string;
    description?: string;
    children?: ChannelNode[];
  };

  type FlatChannel = ChannelNode & {
    depth: number;
    normalizedPath: string;
    parentId?: string;
    hasChildren: boolean;
  };

  type Attachment = {
    id: string;
    label: string;
    thumbnailUrl: string;
  };

  type Message = {
    id: string;
    channelPath: string;
    author: string;
    content: string;
    createdAt: string;
    attachments?: Attachment[];
  };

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
      path: '/general',
      description: 'Announcements that every contributor should read',
      children: [
        {
          id: 'general-engineering',
          name: 'engineering',
          path: '/general/engineering',
          description: 'Roadmaps, RFCs, and team syncs',
          children: [
            {
              id: 'general-engineering-backend',
              name: 'backend',
              path: '/general/engineering/backend',
              description: 'API, data, infra coordination',
              children: [
                {
                  id: 'general-engineering-backend-api',
                  name: 'api-design',
                  path: '/general/engineering/backend/api-design',
                  description: 'Schema reviews and contract design',
                  children: [
                    {
                      id: 'general-engineering-backend-api-graphql',
                      name: 'graphql-spec',
                      path: '/general/engineering/backend/api-design/graphql-spec',
                      description: 'GraphQL schema and federation models',
                    },
                  ],
                },
                {
                  id: 'general-engineering-backend-database',
                  name: 'database',
                  path: '/general/engineering/backend/database',
                  description: 'Postgres, indexing, migration notes',
                },
              ],
            },
            {
              id: 'general-engineering-frontend',
              name: 'frontend',
              path: '/general/engineering/frontend',
              description: 'Client-side UI and experience',
            },
          ],
        },
        {
          id: 'general-marketing',
          name: 'marketing',
          path: '/general/marketing',
          description: 'Campaigns, community, and updates',
        },
      ],
    },
    {
      id: 'projects',
      name: 'projects',
      path: '/projects',
      description: 'Cross-team project rooms',
      children: [
        {
          id: 'projects-vision',
          name: 'vision',
          path: '/projects/vision',
          description: 'Strategy discussions',
        },
        {
          id: 'projects-hackathon',
          name: 'hackathon',
          path: '/projects/hackathon',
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
  const channelCount = flatChannels.length;
  const channelMap = new Map(
    flatChannels.map((channel) => [channel.id, channel]),
  );
  const channelByPath = new Map(
    flatChannels.map((channel) => [channel.normalizedPath, channel]),
  );
  const parentMap = new Map(
    flatChannels.map((channel) => [channel.id, channel.parentId]),
  );

  const allMessages: Message[] = [
    {
      id: 'msg-01',
      channelPath: '/general',
      author: 'Maya',
      content:
        'Welcome to Proxima! Please keep this space for high level updates.',
      createdAt: '2025-12-20T08:30:00Z',
    },
    {
      id: 'msg-02',
      channelPath: '/general/engineering/backend',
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
      channelPath: '/general/engineering/backend/api-design',
      author: 'Sora',
      content: 'API design doc is in the thread. Please add comments by EOD.',
      createdAt: '2025-12-21T04:15:00Z',
    },
    {
      id: 'msg-04',
      channelPath: '/general/engineering/backend/api-design/graphql-spec',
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
      channelPath: '/projects/hackathon',
      author: 'Yui',
      content: 'Checkout the new thread for the photosharing pilot.',
      createdAt: '2025-12-21T09:10:00Z',
    },
  ];

  let newMessageText = '';
  let attachedFiles: string[] = [];
  let sidebarOpen = false;
  let expandedChannelIds = channelTree.map((node) => node.id);
  let activeAncestorIds = new Set<string>();

  const toggleChannel = (id: string) => {
    if (expandedChannelIds.includes(id)) {
      expandedChannelIds = expandedChannelIds.filter((entry) => entry !== id);
      return;
    }
    expandedChannelIds = [...expandedChannelIds, id];
  };

  const getAncestorIds = (channelId?: string): string[] => {
    const ancestors: string[] = [];
    let currentId = channelId ? parentMap.get(channelId) : undefined;
    while (currentId) {
      ancestors.unshift(currentId);
      currentId = parentMap.get(currentId);
    }
    return ancestors;
  };

  const isChannelExpanded = (id: string) =>
    activeAncestorIds.has(id) || expandedChannelIds.includes(id);

  const isNodeVisible = (channel: FlatChannel): boolean => {
    if (!channel.parentId) {
      return true;
    }
    const parent = channelMap.get(channel.parentId);
    if (!parent) {
      return true;
    }
    if (!isNodeVisible(parent)) {
      return false;
    }
    return isChannelExpanded(parent.id);
  };

  $: currentPath = normalizePath($page.url.pathname);
  $: activeChannel = channelByPath.get(currentPath);
  $: isChannelPath = activeChannel !== undefined;
  $: activeAncestorIds = new Set(getAncestorIds(activeChannel?.id));

  $: activeMessages = allMessages
    .filter((message) => message.channelPath === activeChannel?.path)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

  const handleFileChange = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    attachedFiles = Array.from(target.files || []).map((file) => file.name);
  };

  const handleMessageSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!newMessageText.trim() && attachedFiles.length === 0) {
      return;
    }
    newMessageText = '';
    attachedFiles = [];
    const form = event.currentTarget as HTMLFormElement | null;
    form?.reset?.();
  };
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
        <section
          class="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
        >
          <div
            class="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-gray-500"
          >
            <span>Channels</span>
            <span class="text-gray-400">{channelCount}</span>
          </div>
          <div
            class="mt-3 flex-1 overflow-y-auto"
            style="max-height: calc(100vh - 220px);"
          >
            <ul class="space-y-1 text-sm text-gray-600">
              {#each flatChannels as channel (channel.id)}
                {#if isNodeVisible(channel)}
                  <li>
                    <div
                      class="flex items-center gap-2 rounded-lg px-3 py-2 transition hover:bg-gray-50"
                      style={`padding-left: ${channel.depth * 0.9}rem`}
                    >
                      {#if channel.hasChildren}
                        <button
                          type="button"
                          class={`flex h-6 w-6 items-center justify-center rounded-full border border-transparent text-gray-400 transition hover:border-gray-200 hover:text-gray-600 ${
                            isChannelExpanded(channel.id)
                              ? 'text-indigo-600'
                              : ''
                          }`}
                          aria-label={`Toggle ${channel.name} sub-channels`}
                          on:click={() => toggleChannel(channel.id)}
                        >
                          <svg
                            class={`h-3.5 w-3.5 transition ${isChannelExpanded(channel.id) ? 'rotate-90' : ''}`}
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              d="M9 5l7 7-7 7"
                            />
                          </svg>
                        </button>
                      {:else}
                        <span class="h-6 w-6" aria-hidden="true"></span>
                      {/if}
                      <a
                        href={channel.path}
                        class={`truncate ${
                          channel.normalizedPath === currentPath
                            ? 'text-indigo-600'
                            : 'text-gray-600'
                        }`}
                      >
                        {channel.name}
                      </a>
                    </div>
                  </li>
                {/if}
              {/each}
            </ul>
          </div>
        </section>
      </div>
    </aside>

    <div class="flex flex-1 flex-col gap-6 lg:ml-[18rem]">
      {#if isChannelPath}
        <section
          class="flex flex-1 flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-lg shadow-gray-900/5"
        >
          <header class="border-b border-gray-100 px-6 py-5">
            <div class="flex items-center justify-between gap-3">
              <div>
                <p
                  class="text-xs font-semibold uppercase tracking-wide text-indigo-600"
                >
                  Channel
                </p>
                <h1 class="text-2xl font-bold text-gray-900">
                  {activeChannel?.name}
                </h1>
              </div>
              <span
                class="text-xs font-semibold uppercase tracking-wide text-gray-400"
              >
                {activeChannel?.description}
              </span>
            </div>
            <p class="mt-2 text-xs text-gray-400">
              Every channel keeps the last 5 levels of nesting and mirrors the
              URL.
            </p>
          </header>

          <div class="flex flex-1 flex-col px-6 py-6 space-y-6 overflow-y-auto">
            {#if activeMessages.length === 0}
              <p class="text-sm text-gray-500 italic">
                まだメッセージがありません。
              </p>
            {:else}
              <ul class="space-y-5">
                {#each activeMessages as message}
                  <li
                    class="space-y-2 border-b border-gray-100 pb-4 last:border-none last:pb-0"
                  >
                    <div
                      class="flex items-center justify-between text-xs text-gray-400"
                    >
                      <span>{message.author}</span>
                      <span>
                        {new Date(message.createdAt).toLocaleString('ja-JP', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p class="text-sm text-gray-900 whitespace-pre-line">
                      {message.content}
                    </p>
                    {#if message.attachments?.length}
                      <div class="flex flex-wrap gap-3">
                        {#each message.attachments as attachment}
                          <figure
                            class="flex flex-col gap-1 text-[11px] text-gray-500"
                          >
                            <img
                              src={attachment.thumbnailUrl}
                              alt={attachment.label}
                              class="h-20 w-20 rounded-lg border border-gray-200 object-cover"
                              loading="lazy"
                            />
                            <figcaption class="truncate">
                              {attachment.label}
                            </figcaption>
                          </figure>
                        {/each}
                      </div>
                    {/if}
                  </li>
                {/each}
              </ul>
            {/if}
          </div>

          <form
            class="border-t border-gray-100 px-6 py-5 space-y-4"
            on:submit={handleMessageSubmit}
          >
            <div class="space-y-2">
              <label
                for="new-message"
                class="text-sm font-semibold text-gray-700"
                >Post a new message</label
              >
              <textarea
                id="new-message"
                bind:value={newMessageText}
                rows="3"
                placeholder="Share a text update or attach an image (max 10 images)."
                class="w-full rounded-2xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              ></textarea>
            </div>
            <div class="space-y-2 text-xs text-gray-500">
              <label for="message-images" class="font-semibold text-gray-600"
                >Images</label
              >
              <input
                id="message-images"
                type="file"
                accept="image/*"
                multiple
                on:change={handleFileChange}
                class="block w-full text-xs text-gray-500 file:rounded-full file:border-0 file:bg-indigo-50 file:px-3 file:py-1 file:text-indigo-700"
              />
              {#if attachedFiles.length}
                <p class="text-[11px] text-gray-400">
                  Attached: {attachedFiles.join(', ')}
                </p>
              {/if}
            </div>
            <div
              class="flex items-center justify-between text-xs text-gray-400"
            >
              <span>20MB per image · up to 10 attachments</span>
              <button
                type="submit"
                class="inline-flex items-center rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Post
              </button>
            </div>
          </form>
        </section>
      {:else}
        <main class="flex-1">
          <slot />
        </main>
      {/if}
    </div>
  </div>
</div>
