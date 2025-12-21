<script lang="ts">
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ DashboardData } = data);

  function formatDate(dateStr: any) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString();
  }
</script>

<div class="space-y-6">
  <!-- Header / User Info -->
  <div
    class="bg-white shadow rounded-lg p-6 dark:bg-slate-900 dark:border dark:border-slate-800"
  >
    {#if $DashboardData.fetching}
      <p class="text-gray-500 italic dark:text-slate-400">Loading profile...</p>
    {:else if $DashboardData.data?.me}
      <div class="flex items-center space-x-4">
        {#if $DashboardData.data.me.avatarUrl}
          <img
            class="h-16 w-16 rounded-full"
            src={$DashboardData.data.me.avatarUrl}
            alt=""
          />
        {:else}
          <div
            class="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center"
          >
            <span class="text-indigo-600 text-2xl font-bold"
              >{$DashboardData.data.me.displayName?.[0] ||
                $DashboardData.data.me.username[0]}</span
            >
          </div>
        {/if}
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-slate-100">
            Welcome back, {$DashboardData.data.me.displayName ||
              $DashboardData.data.me.username}!
          </h1>
          <p class="text-sm text-gray-500 dark:text-slate-400">
            {$DashboardData.data.me.username}
          </p>
        </div>
      </div>
    {/if}
  </div>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
    <!-- Groups -->
    <section
      class="bg-white shadow rounded-lg overflow-hidden dark:bg-slate-900 dark:border dark:border-slate-800"
    >
      <div
        class="px-6 py-4 border-b border-gray-200 flex justify-between items-center dark:border-slate-700"
      >
        <h2 class="text-lg font-medium text-gray-900 dark:text-slate-100">
          Your Groups
        </h2>
        <a
          href="/groups"
          class="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >View all</a
        >
      </div>
      <ul class="divide-y divide-gray-200 dark:divide-slate-700">
        {#each $DashboardData.data?.me?.groups || [] as membership}
          <li class="px-6 py-4">
            <div class="flex items-center justify-between">
              <div
                class="text-sm font-medium text-indigo-600 truncate dark:text-indigo-400"
              >
                {membership.group.name}
              </div>
              <div class="ml-2 flex-shrink-0 flex">
                <span
                  class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900/80 dark:text-green-200"
                >
                  {membership.role}
                </span>
              </div>
            </div>
          </li>
        {:else}
          <li
            class="px-6 py-4 text-sm text-gray-500 italic dark:text-slate-400"
          >
            No groups found.
          </li>
        {/each}
      </ul>
    </section>

    <!-- Recent Events -->
    <section
      class="bg-white shadow rounded-lg overflow-hidden dark:bg-slate-900 dark:border dark:border-slate-800"
    >
      <div
        class="px-6 py-4 border-b border-gray-200 flex justify-between items-center dark:border-slate-700"
      >
        <h2 class="text-lg font-medium text-gray-900 dark:text-slate-100">
          Upcoming Events
        </h2>
        <a
          href="/events"
          class="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >View all</a
        >
      </div>
      <ul class="divide-y divide-gray-200 dark:divide-slate-700">
        {#each $DashboardData.data?.myEvents || [] as event}
          <li class="px-6 py-4">
            <div class="flex items-center space-x-4">
              <div class="flex-1 min-w-0">
                <p
                  class="text-sm font-medium text-gray-900 truncate dark:text-slate-100"
                >
                  {event.title}
                </p>
                <p class="text-sm text-gray-500 truncate dark:text-slate-400">
                  {event.location || 'No location'}
                </p>
              </div>
              <div
                class="inline-flex items-center text-sm text-gray-500 dark:text-slate-400"
              >
                {formatDate(event.startDate)}
              </div>
            </div>
          </li>
        {:else}
          <li
            class="px-6 py-4 text-sm text-gray-500 italic dark:text-slate-400"
          >
            No upcoming events.
          </li>
        {/each}
      </ul>
    </section>

    <!-- Recent Expenses -->
    <section
      class="bg-white shadow rounded-lg overflow-hidden dark:bg-slate-900 dark:border dark:border-slate-800"
    >
      <div
        class="px-6 py-4 border-b border-gray-200 flex justify-between items-center dark:border-slate-700"
      >
        <h2 class="text-lg font-medium text-gray-900 dark:text-slate-100">
          Recent Expenses
        </h2>
        <a
          href="/expenses"
          class="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >View all</a
        >
      </div>
      <ul class="divide-y divide-gray-200 dark:divide-slate-700">
        {#each $DashboardData.data?.myExpenses || [] as expense}
          <li class="px-6 py-4">
            <div class="flex items-center justify-between">
              <div class="flex flex-col">
                <span
                  class="text-sm font-medium text-gray-900 dark:text-slate-100"
                  >{expense.title}</span
                >
                <span class="text-xs text-gray-500 dark:text-slate-400"
                  >{formatDate(expense.createdAt)}</span
                >
              </div>
              <div class="flex items-center space-x-3">
                <span
                  class="text-sm font-bold text-gray-900 dark:text-slate-100"
                  >¥{expense.amount.toLocaleString()}</span
                >
                <span
                  class={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                    expense.status === 'APPROVED'
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/80 dark:text-green-200'
                      : expense.status === 'PENDING'
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/80 dark:text-yellow-200'
                        : 'bg-gray-100 text-gray-800 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  {expense.status}
                </span>
              </div>
            </div>
          </li>
        {:else}
          <li
            class="px-6 py-4 text-sm text-gray-500 italic dark:text-slate-400"
          >
            No expenses found.
          </li>
        {/each}
      </ul>
    </section>

    <!-- Albums -->
    <section
      class="bg-white shadow rounded-lg overflow-hidden dark:bg-slate-900 dark:border dark:border-slate-800"
    >
      <div
        class="px-6 py-4 border-b border-gray-200 flex justify-between items-center dark:border-slate-700"
      >
        <h2 class="text-lg font-medium text-gray-900 dark:text-slate-100">
          Albums
        </h2>
        <a
          href="/albums"
          class="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >View all</a
        >
      </div>
      <div class="p-6 grid grid-cols-2 gap-4">
        {#each $DashboardData.data?.albums || [] as album}
          <div
            class="group relative bg-gray-100 rounded-lg overflow-hidden aspect-square flex flex-col items-center justify-center p-4 hover:bg-gray-200 transition dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <div class="text-indigo-600 mb-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-8 w-8"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <span
              class="text-sm font-medium text-gray-900 text-center dark:text-slate-100"
              >{album.title}</span
            >
            <span class="text-xs text-gray-500 dark:text-slate-400"
              >{album.photoCount} photos</span
            >
          </div>
        {:else}
          <p
            class="col-span-2 text-sm text-gray-500 italic dark:text-slate-400"
          >
            No albums found.
          </p>
        {/each}
      </div>
    </section>
  </div>
</div>
