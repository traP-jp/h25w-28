<script lang="ts">
  import { graphql } from '$houdini';
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ EventDetail } = data);

  let editingChannel = false;
  let selectedChannelId = '';

  const updateChannelMutation = graphql(`
    mutation UpdateEventChannel_Detail($id: ID!, $relatedChannelId: ID) {
      updateEvent(id: $id, input: { relatedChannelId: $relatedChannelId }) {
        id
        relatedChannel {
          id
          name
          path
        }
      }
    }
  `);

  async function handleUpdateChannel() {
    if (!$EventDetail.data?.event) return;
    
    try {
      await updateChannelMutation.mutate({
        id: $EventDetail.data.event.id,
        relatedChannelId: selectedChannelId || null
      });
      editingChannel = false;
    } catch (e) {
      console.error('Failed to update channel:', e);
      alert('Failed to update channel. Please try again.');
    }
  }

  function startEditing() {
    selectedChannelId = $EventDetail.data?.event?.relatedChannel?.id || '';
    editingChannel = true;
  }

  function formatDate(dateStr: any) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString();
  }
</script>

<div class="max-w-3xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
  {#if $EventDetail.fetching}
    <div class="flex justify-center py-12">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
    </div>
  {:else if $EventDetail.errors}
    <div class="bg-red-50 border-l-4 border-red-400 p-4">
      <div class="flex">
        <div class="flex-shrink-0">
          <svg class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
          </svg>
        </div>
        <div class="ml-3">
          <p class="text-sm text-red-700">
            Error loading event details.
          </p>
        </div>
      </div>
    </div>
  {:else if $EventDetail.data?.event}
    {@const event = $EventDetail.data.event}
    <div class="bg-white shadow overflow-hidden sm:rounded-lg">
      <div class="px-4 py-5 sm:px-6 flex justify-between items-center">
        <div>
          <h1 class="text-3xl font-bold text-gray-900">{event.title}</h1>
          <p class="mt-1 max-w-2xl text-sm text-gray-500">
            Organized by {event.organizer.displayName || event.organizer.username}
            {#if event.organizerGroup}
              <span class="ml-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                {event.organizerGroup.name}
              </span>
            {/if}
          </p>
        </div>
        <div>
           {#if event.isOpenParticipation}
            <span class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
              Open Participation
            </span>
           {/if}
        </div>
      </div>
      <div class="border-t border-gray-200 px-4 py-5 sm:px-6">
        <dl class="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2">
          <div class="sm:col-span-1">
            <dt class="text-sm font-medium text-gray-500">Starts</dt>
            <dd class="mt-1 text-sm text-gray-900">{formatDate(event.startDate)}</dd>
          </div>
          <div class="sm:col-span-1">
            <dt class="text-sm font-medium text-gray-500">Ends</dt>
            <dd class="mt-1 text-sm text-gray-900">{formatDate(event.endDate)}</dd>
          </div>
          {#if event.location}
            <div class="sm:col-span-2">
              <dt class="text-sm font-medium text-gray-500">Location</dt>
              <dd class="mt-1 text-sm text-gray-900">{event.location}</dd>
            </div>
          {/if}
          <div class="sm:col-span-2">
            <dt class="text-sm font-medium text-gray-500">Description</dt>
            <dd class="mt-1 text-sm text-gray-900 whitespace-pre-wrap">{event.description || 'No description provided.'}</dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="text-sm font-medium text-gray-500 mb-2">Participants ({event.participants.length})</dt>
            <dd class="mt-1 text-sm text-gray-900">
              {#if event.participants.length > 0}
                <ul class="border border-gray-200 rounded-md divide-y divide-gray-200">
                  {#each event.participants as participant}
                    <li class="pl-3 pr-4 py-3 flex items-center justify-between text-sm">
                      <div class="w-0 flex-1 flex items-center">
                        <span class="inline-block h-8 w-8 rounded-full overflow-hidden bg-gray-100">
                          <svg class="h-full w-full text-gray-300" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M24 20.993V24H0v-2.996A14.977 14.977 0 0112.004 15c4.904 0 9.26 2.354 11.996 5.993zM16.002 8.999a4 4 0 11-8 0 4 4 0 018 0z" />
                          </svg>
                        </span>
                        <span class="ml-2 truncate font-medium">{participant.user.displayName || participant.user.username}</span>
                      </div>
                    </li>
                  {/each}
                </ul>
              {:else}
                <p class="text-gray-500">No participants yet.</p>
              {/if}
            </dd>
          </div>
        </dl>
      </div>
    </div>

    <!-- Related Channel -->
    <div class="mt-6 bg-white shadow overflow-hidden sm:rounded-lg">
      <div class="px-4 py-5 sm:px-6">
        <div class="flex justify-between items-center">
          <h3 class="text-lg font-medium text-gray-900">Related Channel</h3>
          {#if !editingChannel}
            <button 
              on:click={startEditing}
              class="text-sm text-indigo-600 hover:text-indigo-500 font-medium"
            >
              Edit
            </button>
          {/if}
        </div>
        
        {#if editingChannel}
          <div class="mt-4 space-y-4">
            <div>
              <label for="channel-select" class="block text-sm font-medium text-gray-700">Select Channel</label>
              <select
                id="channel-select"
                bind:value={selectedChannelId}
                class="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
              >
                <option value="">None</option>
                {#each $EventDetail.data?.allChannels || [] as channel}
                  <option value={channel.id}>#{channel.path}</option>
                {/each}
              </select>
            </div>
            <div class="flex space-x-3">
              <button
                on:click={handleUpdateChannel}
                class="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Save
              </button>
              <button
                on:click={() => editingChannel = false}
                class="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Cancel
              </button>
            </div>
          </div>
        {:else if event.relatedChannel}
          <div class="mt-2">
            <a href="/channels/{event.relatedChannel.path}" class="text-indigo-600 hover:text-indigo-500">
              #{event.relatedChannel.path} →
            </a>
          </div>
        {:else}
          <p class="mt-2 text-sm text-gray-500">No channel linked to this event.</p>
        {/if}
      </div>
    </div>

    <!-- Album Link -->
    {@const album = $EventDetail.data?.albumByEvent}
    {#if album}
      <div class="mt-6 bg-white shadow overflow-hidden sm:rounded-lg">
        <div class="px-4 py-5 sm:px-6 flex justify-between items-center">
          <div>
            <h3 class="text-lg font-medium text-gray-900">{album.title || 'Event Album'}</h3>
            <p class="mt-1 text-sm text-gray-500">View photos from this event</p>
          </div>
          <a href="/albums/{album.id}" class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700">
            View Album →
          </a>
        </div>
      </div>
    {/if}

    <div class="mt-6">
        <a href="/events" class="text-indigo-600 hover:text-indigo-500 font-medium">
            &larr; Back to Events
        </a>
    </div>
  {:else}
    <div class="text-center py-12">
        <p class="text-gray-500">Event not found.</p>
    </div>
  {/if}
</div>
