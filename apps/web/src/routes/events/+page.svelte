<script lang="ts">
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ EventsPage } = data);

  const createEventMutation = graphql(`
    mutation CreateEventOnPage($input: CreateEventInput!) {
      createEvent(input: $input) {
        id
        title
        startDate
        endDate
        location
        description
        organizer {
          displayName
          username
        }
        organizerGroup {
          name
        }
        relatedChannel {
          id
        }
        participants {
          user {
            displayName
          }
        }
      }
    }
  `);

  const createChannelMutation = graphql(`
    mutation CreateChannelOnEventPage($input: CreateChannelInput!) {
      createChannel(input: $input) {
        id
        name
      }
    }
  `);

  let showModal = false;
  let dialog: HTMLDialogElement;

  $: if (dialog && showModal) dialog.showModal();
  $: if (dialog && !showModal) dialog.close();
  let newEvent = {
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    location: '',
    isOpenParticipation: false,
    organizerGroupId: '',
    invitedGroupIds: [] as string[],
    participantIds: [] as string[],
    relatedChannelId: '',
    createChannelName: '',
    createChannelParentId: '',
  };

  function formatDate(dateStr: any) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString();
  }

  async function handleCreateEvent() {
    try {
      let finalChannelId = newEvent.relatedChannelId;

      if (newEvent.createChannelName) {
        // Create new channel
        const channelRes = await createChannelMutation.mutate({
          input: {
            name: newEvent.createChannelName,
            description: `Channel for event: ${newEvent.title}`,
            parentId: newEvent.createChannelParentId || null,
          },
        });
        if (channelRes.data?.createChannel?.id) {
          finalChannelId = channelRes.data.createChannel.id;
        }
      }

      await createEventMutation.mutate({
        input: {
          title: newEvent.title,
          description: newEvent.description,
          startDate: new Date(newEvent.startDate).toISOString(),
          endDate: new Date(newEvent.endDate).toISOString(),
          location: newEvent.location,
          isOpenParticipation: newEvent.isOpenParticipation,
          organizerGroupId: newEvent.organizerGroupId || null,
          invitedGroupIds: newEvent.invitedGroupIds,
          participantIds: newEvent.participantIds,
          relatedChannelId: finalChannelId || null,
        },
      });
      showModal = false;
      newEvent = {
        title: '',
        description: '',
        startDate: '',
        endDate: '',
        location: '',
        isOpenParticipation: false,
        organizerGroupId: '',
        invitedGroupIds: [],
        participantIds: [],
        relatedChannelId: '',
        createChannelName: '',
        createChannelParentId: '',
      };
      await EventsPage.fetch({ policy: CachePolicy.NetworkOnly });
    } catch (e) {
      console.error(e);
    }
  }
</script>

<div class="space-y-6">
  <div class="flex justify-between items-center">
    <h1 class="text-3xl font-bold text-gray-900">Events</h1>
    <button
      on:click={() => (showModal = true)}
      class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
    >
      Create Event
    </button>
  </div>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
    {#each $EventsPage.data?.events || [] as event}
      <div class="bg-white shadow rounded-lg overflow-hidden flex flex-col">
        <div class="px-6 py-5 flex-1">
          <div class="flex justify-between items-start">
            <div>
              <h3 class="text-lg font-medium text-gray-900">{event.title}</h3>
              <p class="text-sm text-gray-500">
                by {event.organizer.displayName || event.organizer.username}
                {#if event.organizerGroup}
                  ({event.organizerGroup.name})
                {/if}
              </p>
            </div>
          </div>
          <div class="mt-4 space-y-2">
            <div class="flex items-center text-sm text-gray-500">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-4 w-4 mr-2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              {formatDate(event.startDate)} - {formatDate(event.endDate)}
            </div>
            {#if event.location}
              <div class="flex items-center text-sm text-gray-500">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  class="h-4 w-4 mr-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                {event.location}
              </div>
            {/if}
          </div>
          <p class="mt-4 text-sm text-gray-700 line-clamp-3">
            {event.description || 'No description'}
          </p>
        </div>
        <div class="bg-gray-50 px-6 py-3 flex justify-between items-center">
          <span class="text-xs text-gray-500"
            >{event.participants.length} participants</span
          >
          <a
            href="/events/{event.id}"
            class="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >Details &rarr;</a
          >
        </div>
      </div>
    {:else}
      <div class="col-span-full py-12 text-center bg-white shadow rounded-lg">
        <p class="text-gray-500">No events found.</p>
      </div>
    {/each}
  </div>

  <dialog
    bind:this={dialog}
    on:close={() => (showModal = false)}
    on:click={(e) => {
      if (e.target === dialog) dialog.close();
    }}
    class="rounded-lg text-left overflow-y-auto max-h-[90vh] shadow-xl transform transition-all sm:max-w-lg sm:w-full sm:p-6 backdrop:bg-gray-500/75 p-0 m-auto"
  >
    <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
      <div>
        <h3 class="text-lg leading-6 font-medium text-gray-900">
          Create New Event
        </h3>
        <div class="mt-4 space-y-4">
          <div>
            <label for="title" class="block text-sm font-medium text-gray-700"
              >Title</label
            >
            <input
              type="text"
              id="title"
              bind:value={newEvent.title}
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div>
            <label for="desc" class="block text-sm font-medium text-gray-700"
              >Description</label
            >
            <textarea
              id="desc"
              bind:value={newEvent.description}
              rows="2"
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            ></textarea>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="start" class="block text-sm font-medium text-gray-700"
                >Start Date</label
              >
              <input
                type="datetime-local"
                id="start"
                bind:value={newEvent.startDate}
                class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>
            <div>
              <label for="end" class="block text-sm font-medium text-gray-700"
                >End Date</label
              >
              <input
                type="datetime-local"
                id="end"
                bind:value={newEvent.endDate}
                class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>
          </div>
          <div>
            <label for="loc" class="block text-sm font-medium text-gray-700"
              >Location</label
            >
            <input
              type="text"
              id="loc"
              bind:value={newEvent.location}
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div class="flex items-center">
            <input
              type="checkbox"
              id="open"
              bind:checked={newEvent.isOpenParticipation}
              class="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
            />
            <label for="open" class="ml-2 block text-sm text-gray-900"
              >Open Participation</label
            >
          </div>
          
          <div class="space-y-4 pt-4 border-t border-gray-200">
            <h4 class="text-sm font-medium text-gray-900">Related Channel</h4>
            <div>
              <label for="relChannel" class="block text-sm font-medium text-gray-700">Select Existing Channel</label>
              <select
                id="relChannel"
                bind:value={newEvent.relatedChannelId}
                disabled={!!newEvent.createChannelName}
                class="mt-1 block w-full pl-3 pr-10 py-2 text-base border border-gray-300 bg-white shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md disabled:bg-gray-100 disabled:text-gray-500"
              >
                <option value="">None</option>
                {#each $EventsPage.data?.allChannels || [] as channel}
                  <option value={channel.id}>{channel.name}</option>
                {/each}
              </select>
            </div>
            
            <div class="relative">
              <div class="absolute inset-0 flex items-center" aria-hidden="true">
                <div class="w-full border-t border-gray-300"></div>
              </div>
              <div class="relative flex justify-center">
                <span class="px-2 bg-white text-sm text-gray-500">OR</span>
              </div>
            </div>

            <div>
              <label for="newChannelName" class="block text-sm font-medium text-gray-700">Create New Channel</label>
              <input
                type="text"
                id="newChannelName"
                bind:value={newEvent.createChannelName}
                disabled={!!newEvent.relatedChannelId}
                placeholder="Enter channel name"
                class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm disabled:bg-gray-100 disabled:text-gray-500"
              />
              <p class="mt-1 text-xs text-gray-500">Leaving this blank will not create a new channel.</p>
            </div>

            {#if newEvent.createChannelName}
              <div class="pl-4 border-l-2 border-indigo-100">
                <label for="newChannelParent" class="block text-sm font-medium text-gray-700">Parent Channel (Optional)</label>
                <select
                  id="newChannelParent"
                  bind:value={newEvent.createChannelParentId}
                  class="mt-1 block w-full pl-3 pr-10 py-2 text-base border border-gray-300 bg-white shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                >
                  <option value="">No Parent (Top Level)</option>
                  {#each $EventsPage.data?.allChannels || [] as channel}
                    <option value={channel.id}>{channel.name} ({channel.id})</option>
                  {/each}
                </select>
                <p class="mt-1 text-xs text-gray-500">Where should this new channel be located?</p>
              </div>
            {/if}
          </div>

          <details class="group">
            <summary
              class="flex justify-between items-center font-medium cursor-pointer list-none text-gray-700"
            >
              <span>Advanced Settings</span>
              <span class="transition group-open:rotate-180">
                <svg
                  fill="none"
                  height="24"
                  shape-rendering="geometricPrecision"
                  stroke="currentColor"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.5"
                  viewBox="0 0 24 24"
                  width="24"><path d="M6 9l6 6 6-6"></path></svg
                >
              </span>
            </summary>
            <div class="mt-4 space-y-4 text-gray-700">
              <div class="space-y-4">
                <div>
                  <label
                    for="orgGroup"
                    class="block text-sm font-medium text-gray-700"
                    >Organizer Group</label
                  >
                  <select
                    id="orgGroup"
                    bind:value={newEvent.organizerGroupId}
                    class="mt-1 block w-full pl-3 pr-10 py-2 text-base border border-gray-300 bg-white shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                  >
                    <option value="">None</option>
                    {#each $EventsPage.data?.groups || [] as group}
                      <option value={group.id}>{group.name}</option>
                    {/each}
                  </select>
                </div>

                <div>
                  <label
                    for="invitedGroups"
                    class="block text-sm font-medium text-gray-700"
                    >Invited Groups</label
                  >
                  <select
                    id="invitedGroups"
                    multiple
                    bind:value={newEvent.invitedGroupIds}
                    class="mt-1 block w-full pl-3 pr-10 py-2 text-base border border-gray-300 bg-white shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                  >
                    {#each $EventsPage.data?.groups || [] as group}
                      <option value={group.id}>{group.name}</option>
                    {/each}
                  </select>
                  <p class="mt-1 text-xs text-gray-500">
                    Ctrl/Cmd+Click to select multiple
                  </p>
                </div>
              </div>

              <div>
                <label
                  for="participants"
                  class="block text-sm font-medium text-gray-700"
                  >Participants</label
                >
                <select
                  id="participants"
                  multiple
                  bind:value={newEvent.participantIds}
                  class="mt-1 block w-full pl-3 pr-10 py-2 text-base border border-gray-300 bg-white shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md h-32"
                >
                  {#each $EventsPage.data?.users || [] as user}
                    <option value={user.id}
                      >{user.displayName || user.username}</option
                    >
                  {/each}
                </select>
                <p class="mt-1 text-xs text-gray-500">
                  Ctrl/Cmd+Click to select multiple
                </p>
              </div>
            </div>
          </details>
        </div>
      </div>
      <div class="mt-5 sm:mt-6 flex space-x-3">
        <button
          on:click={() => (showModal = false)}
          class="flex-1 inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 sm:text-sm"
          >Cancel</button
        >
        <button
          on:click={handleCreateEvent}
          class="flex-1 inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 sm:text-sm"
          >Create</button
        >
      </div>
    </div>
  </dialog>
</div>
