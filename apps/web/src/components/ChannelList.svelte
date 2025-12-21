<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import type { FlatChannel } from './types';
  import { graphql, CachePolicy } from '$houdini';

  export let currentPath = '/';

  onMount(() => {
      getAllChannels.fetch();
  });

  const getAllChannels = graphql(`
    query GetAllChannels {
        allChannels {
            id
            name
            path
            depth
            parentId
        }
    }
  `);

  const createChannelMutation = graphql(`
    mutation CreateChannel($input: CreateChannelInput!) {
        createChannel(input: $input) {
            id
            name
            path
            depth
            parentId
        }
    }
  `);

  const channelCreatedSubscription = graphql(`
    subscription ChannelCreated {
        channelCreated {
            id
            name
            path
            depth
            parentId
        }
    }
  `);

  let channels: FlatChannel[] = [];
  $: if ($getAllChannels.data) {
    channels = $getAllChannels.data.allChannels.map(c => ({
      ...c,
      normalizedPath: c.path, // Assuming path is already normalized or close enough for now
      hasChildren: false // specific logic needed if we want to show expanders. Or we do a 2-pass.
    })).sort((a, b) => a.path.localeCompare(b.path));
    
    // Post-process for hasChildren
    const parentIds = new Set(channels.map(c => c.parentId).filter(Boolean));
    channels = channels.map(c => ({
        ...c,
        hasChildren: parentIds.has(c.id)
    }));
  }

  // Handle subscription
  $: if (browser) {
      channelCreatedSubscription.listen(() => {
          // Invalidate or refetch is simplest. 
          // Or append manually. Houdini cache might handle this if configured?
          // For now, let's just refetch to be safe/easy.
          getAllChannels.fetch({ policy: CachePolicy.NetworkOnly });
      });
  }

  let expandedChannelIds = new Set<string>();
  let parentMap = new Map<string, string | undefined>();
  let initialized = false;

  let newChannelName = '';
  let selectedParentId = '';
  let showModal = false;
  let dialog: HTMLDialogElement;
  let parentCandidates: FlatChannel[] = [];
  let selectedParent: FlatChannel | undefined;
  let selectedDepth = 0;
  let depthOverflow = false;
  let canCreateChannel = false;
  let visibleChannelIds = new Set<string>();

  $: parentMap = new Map(
    channels.map((channel) => [channel.id, channel.parentId]),
  );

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
  $: if (dialog) {
    if (showModal) {
      dialog.showModal();
    } else {
      dialog.close();
    }
  }
  $: parentCandidates = channels.filter((channel) => channel.depth < 4);
  $: selectedParent = selectedParentId
    ? channels.find(c => c.id === selectedParentId)
    : undefined;
  $: selectedDepth = (selectedParent?.depth ?? -1) + 1;
  $: depthOverflow = selectedDepth > 4;
  $: canCreateChannel = Boolean(newChannelName.trim()) && !depthOverflow;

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

  const areAncestorsExpanded = (
    channel: FlatChannel,
    parentLookup: Map<string, string | undefined>,
    expanded: Set<string>,
    activeAncestors: Set<string>,
  ) => {
    let ancestorId = channel.parentId;
    while (ancestorId) {
      if (!activeAncestors.has(ancestorId) && !expanded.has(ancestorId)) {
        return false;
      }
      ancestorId = parentLookup.get(ancestorId);
    }
    return true;
  };

  $: visibleChannelIds = new Set(
    channels
      .filter(
        (channel) =>
          !channel.parentId ||
          areAncestorsExpanded(
            channel,
            parentMap,
            expandedChannelIds,
            activeAncestorIds,
          ),
      )
      .map((channel) => channel.id),
  );

  const handleCreateChannel = async () => {
    const trimmedName = newChannelName.trim();
    if (!trimmedName || depthOverflow) {
      return;
    }

    try {
        await createChannelMutation.mutate({
            input: {
                name: trimmedName,
                parentId: selectedParentId || undefined
            }
        });
        
        // Subscription will pick it up or we refetch implicitly?
        // createChannelMutation result can be used to update cache if manual.
        // For now rely on subscription or refetch.
        getAllChannels.fetch({ policy: CachePolicy.NetworkOnly });
        
        newChannelName = '';
        selectedParentId = '';
        showModal = false;
    } catch (e) {
        console.error('Failed to create channel', e);
    }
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
      <div class="flex items-center gap-3">
        <span class="text-gray-400 dark:text-slate-500">{channels.length}</span>
        <button
          type="button"
          class="inline-flex items-center px-3 py-1.5 border border-transparent text-[10px] font-semibold tracking-wider rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:bg-slate-800 dark:text-indigo-300"
          on:click={() => (showModal = true)}
        >
          New Channel
        </button>
      </div>
    </div>
    <div
      class="mt-3 flex-1 overflow-y-auto"
      style="max-height: calc(100vh - 260px);"
    >
      <ul class="space-y-1 text-sm text-gray-600 dark:text-slate-200">
        {#each channels as channel (channel.id)}
          {#if visibleChannelIds.has(channel.id)}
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

      <dialog
        bind:this={dialog}
        on:close={() => (showModal = false)}
        on:click={(event) => {
          if (event.target === dialog) dialog.close();
        }}
        class="rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:max-w-lg sm:w-full sm:p-6 backdrop:bg-gray-500/75 p-0 m-auto"
      >
        <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
          <div>
            <h3 class="text-lg leading-6 font-medium text-gray-900">
              Create Channel
            </h3>
            <div class="mt-4 space-y-4">
              <div>
                <label
                  for="channel-parent"
                  class="block text-sm font-medium text-gray-700"
                  >Parent channel</label
                >
                <select
                  id="channel-parent"
                  bind:value={selectedParentId}
                  class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                  <option value="">Root channel</option>
                  {#each parentCandidates as parent}
                    <option value={parent.id}>
                      {parent.depth
                        ? `${'--'.repeat(parent.depth)} `
                        : ''}{parent.name}
                    </option>
                  {/each}
                </select>
                <p class="mt-1 text-xs text-gray-500">
                  New channel depth {selectedDepth} / 4
                </p>
                {#if depthOverflow}
                  <p class="text-xs text-red-500">
                    Channels deeper than 5 levels (depth 0-4) cannot be created.
                  </p>
                {/if}
              </div>
              <div>
                <label
                  for="channel-name"
                  class="block text-sm font-medium text-gray-700">Name</label
                >
                <input
                  type="text"
                  id="channel-name"
                  bind:value={newChannelName}
                  class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>
            </div>
          </div>
          <div class="mt-5 sm:mt-6 flex space-x-3">
            <button
              type="button"
              on:click={() => (showModal = false)}
              class="flex-1 inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              on:click={handleCreateChannel}
              disabled={!canCreateChannel}
              class="flex-1 inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed sm:text-sm"
            >
              Create
            </button>
          </div>
        </div>
      </dialog>
    </div>
  </section>
</div>
