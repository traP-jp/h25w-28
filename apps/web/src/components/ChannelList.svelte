<script lang="ts">
  import type { FlatChannel } from './types';

  export let channels: FlatChannel[];
  export let currentPath = '/';

  let expandedChannelIds = new Set<string>();
  let parentMap = new Map<string, string | undefined>();
  let channelMap = new Map<string, FlatChannel>();
  let initialized = false;

  $: parentMap = new Map(
    channels.map((channel) => [channel.id, channel.parentId]),
  );
  $: channelMap = new Map(channels.map((channel) => [channel.id, channel]));

  $: if (!initialized && channels.length) {
    expandedChannelIds = new Set(
      channels
        .filter((channel) => !channel.parentId)
        .map((channel) => channel.id),
    );
    initialized = true;
  }

  const getAncestorIds = (channelId?: string): string[] => {
    const ancestors: string[] = [];
    let currentId = channelId ? parentMap.get(channelId) : undefined;
    while (currentId) {
      ancestors.unshift(currentId);
      currentId = parentMap.get(currentId);
    }
    return ancestors;
  };

  $: activeChannel = channels.find(
    (channel) => channel.normalizedPath === currentPath,
  );
  $: activeAncestorIds = new Set(getAncestorIds(activeChannel?.id));

  const toggleChannel = (id: string) => {
    const next = new Set(expandedChannelIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    expandedChannelIds = next;
  };

  const isChannelExpanded = (id: string) =>
    activeAncestorIds.has(id) || expandedChannelIds.has(id);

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
</script>

<div class="flex h-full flex-col gap-4">
  <section
    class="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
  >
    <div
      class="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400"
    >
      <span>Channels</span>
      <span class="text-gray-400 dark:text-slate-500">{channels.length}</span>
    </div>
    <div
      class="mt-3 flex-1 overflow-y-auto"
      style="max-height: calc(100vh - 260px);"
    >
      <ul class="space-y-1 text-sm text-gray-600 dark:text-slate-200">
        {#each channels as channel (channel.id)}
          {#if isNodeVisible(channel)}
            <li>
              <div
                class="flex items-center gap-2 rounded-lg px-3 py-2 transition hover:bg-gray-50 dark:hover:bg-slate-700"
                style={`padding-left: ${channel.depth * 0.9}rem`}
              >
                {#if channel.hasChildren}
                  <button
                    type="button"
                    class={`flex h-6 w-6 items-center justify-center rounded-full border border-transparent text-gray-400 transition hover:border-gray-200 hover:text-gray-600 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-100 ${
                      isChannelExpanded(channel.id) ? 'text-indigo-600' : ''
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
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-gray-600 dark:text-slate-200'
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
