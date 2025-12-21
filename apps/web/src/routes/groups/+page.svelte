<script lang="ts">
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ GroupsPage } = data);

  const createGroupMutation = graphql(`
    mutation CreateGroupOnPage($input: CreateGroupInput!) {
      createGroup(input: $input) {
        id
        name
      }
    }
  `);

  let newGroupName = '';
  let newGroupDescription = '';
  let showModal = false;
  let dialog: HTMLDialogElement;

  $: if (dialog && showModal) dialog.showModal();
  $: if (dialog && !showModal) dialog.close();

  async function handleCreateGroup() {
    try {
      await createGroupMutation.mutate({
        input: {
          name: newGroupName,
          description: newGroupDescription,
        },
      });
      newGroupName = '';
      newGroupDescription = '';
      showModal = false;
      // Re-fetch groups
      await GroupsPage.fetch({ policy: CachePolicy.NetworkOnly });
    } catch (e) {
      console.error(e);
    }
  }
</script>

<div class="space-y-6">
  <div class="flex justify-between items-center">
    <h1 class="text-3xl font-bold text-gray-900">Groups</h1>
    <button
      on:click={() => (showModal = true)}
      class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
    >
      New Group
    </button>
  </div>

  <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {#each $GroupsPage.data?.groups || [] as group}
      <div class="bg-white shadow rounded-lg overflow-hidden flex flex-col">
        <div class="px-6 py-5 flex-1">
          <h3 class="text-lg font-medium text-gray-900">{group.name}</h3>
          <p class="mt-1 text-sm text-gray-500">
            {group.description || 'No description'}
          </p>
          <div class="mt-4">
            <h4
              class="text-xs font-semibold text-gray-400 uppercase tracking-wider"
            >
              Members ({group.members.length})
            </h4>
            <div class="mt-2 flex -space-x-2 overflow-hidden">
              {#each group.members.slice(0, 5) as member}
                <div
                  class="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600"
                >
                  {member.user.displayName?.[0] || member.user.username[0]}
                </div>
              {/each}
              {#if group.members.length > 5}
                <div
                  class="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-600"
                >
                  +{group.members.length - 5}
                </div>
              {/if}
            </div>
          </div>
        </div>
        <div class="bg-gray-50 px-6 py-3">
          <a
            href="/groups/{group.id}"
            class="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >View details &rarr;</a
          >
        </div>
      </div>
    {:else}
      <div class="col-span-full py-12 text-center bg-white shadow rounded-lg">
        <p class="text-gray-500">No groups found. Create one to get started!</p>
      </div>
    {/each}
  </div>

  <dialog
    bind:this={dialog}
    on:close={() => (showModal = false)}
    on:click={(e) => {
      if (e.target === dialog) dialog.close();
    }}
    class="rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:max-w-lg sm:w-full sm:p-6 backdrop:bg-gray-500/75 p-0 m-auto"
  >
    <div class="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
      <div>
        <h3 class="text-lg leading-6 font-medium text-gray-900">
          Create New Group
        </h3>
        <div class="mt-4 space-y-4">
          <div>
            <label for="name" class="block text-sm font-medium text-gray-700"
              >Name</label
            >
            <input
              type="text"
              id="name"
              bind:value={newGroupName}
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div>
            <label
              for="description"
              class="block text-sm font-medium text-gray-700">Description</label
            >
            <textarea
              id="description"
              bind:value={newGroupDescription}
              rows="3"
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            ></textarea>
          </div>
        </div>
      </div>
      <div class="mt-5 sm:mt-6 flex space-x-3">
        <button
          on:click={() => (showModal = false)}
          class="flex-1 inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:text-sm"
        >
          Cancel
        </button>
        <button
          on:click={handleCreateGroup}
          class="flex-1 inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:text-sm"
        >
          Create
        </button>
      </div>
    </div>
  </dialog>
</div>

