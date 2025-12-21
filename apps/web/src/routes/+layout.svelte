<script lang="ts">
  import '../app.css';
  import { page } from '$app/stores';

  import type { FlatChannel } from '../components/types';
  import ChannelList from '../components/ChannelList.svelte';
  import { channels as defaultChannels, normalizePath } from '../data/channels';

  const quickLinks = [
    { name: 'Dashboard', path: '/' },
    { name: 'Events', path: '/events' },
    { name: 'Groups', path: '/groups' },
    { name: 'Expenses', path: '/expenses' },
    { name: 'Albums', path: '/albums' },
  ];

  let sidebarOpen = false;
  let currentPath = '/';
  let channelList: FlatChannel[] = defaultChannels;

  const slugify = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const handleCreateChannel = (
    event: CustomEvent<{ name: string; parentId?: string }>,
  ) => {
    const trimmedName = event.detail.name.trim();
    if (!trimmedName) return;

    const parent = event.detail.parentId
      ? channelList.find((channel) => channel.id === event.detail.parentId)
      : undefined;
    const depth = (parent?.depth ?? -1) + 1;
    if (depth > 4) return;

    const slug = slugify(trimmedName) || `channel-${Date.now()}`;
    const basePath = parent ? parent.path : '/channels';
    const path = normalizePath(`${basePath}/${slug}`);
    const nextId = `channel-${Date.now()}-${Math.random()
      .toString(16)
      .slice(2)}`;
    const newChannel: FlatChannel = {
      id: nextId,
      name: trimmedName,
      path,
      depth,
      normalizedPath: path,
      parentId: parent?.id,
      hasChildren: false,
    };

    const updatedChannels = channelList.map((channel) =>
      channel.id === parent?.id ? { ...channel, hasChildren: true } : channel,
    );

    channelList = [...updatedChannels, newChannel];
  };

  $: currentPath = normalizePath($page.url.pathname);
</script>

<div class="min-h-screen bg-gray-50 dark:bg-slate-900">
  <nav
    class="border-b border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900"
  >
    <div
      class="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8"
    >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:border-gray-300 hover:bg-gray-50 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-slate-800"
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
        <span class="text-sm text-gray-500 dark:text-slate-400">Text SNS</span>
      </div>
      <div class="flex items-center gap-4">
        <p
          class="hidden text-xs uppercase tracking-widest text-gray-400 lg:block dark:text-slate-500"
        >
          Channels keep URLs
        </p>
      </div>
    </div>
  </nav>

  {#if sidebarOpen}
    <div
      class="fixed inset-0 z-20 bg-black/40 dark:bg-slate-900/70 lg:hidden"
      on:click={() => (sidebarOpen = false)}
      aria-hidden="true"
    ></div>
  {/if}

  <div class="relative mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-8">
    <aside
      class={`fixed inset-y-0 left-0 z-30 w-full max-w-xs border-r border-gray-200 bg-white p-4 transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 lg:w-72 lg:border-0 dark:border-slate-700 dark:bg-slate-900 max-h-screen overflow-y-auto ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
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
          class="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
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
                class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 hover:text-gray-900 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                {link.name}
              </a>
            {/each}
          </div>
        </section>
        <ChannelList
          channels={channelList}
          {currentPath}
          on:create-channel={handleCreateChannel}
        />
      </div>
    </aside>

    <div class="flex flex-1 flex-col gap-6">
      <main class="flex-1 text-slate-900 dark:text-slate-100">
        <slot />
      </main>
    </div>
  </div>
</div>
