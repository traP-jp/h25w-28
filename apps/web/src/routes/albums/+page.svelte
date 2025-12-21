<script lang="ts">
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ AlbumsPage } = data);

  function formatDate(dateStr: any) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString();
  }
</script>

<div class="space-y-6">
  <div class="flex justify-between items-center">
    <h1 class="text-3xl font-bold text-gray-900">Photo Albums</h1>
  </div>

  <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {#each $AlbumsPage.data?.albums || [] as album}
      <div class="bg-white shadow rounded-lg overflow-hidden flex flex-col hover:shadow-md transition">
        <div class="aspect-video bg-gray-100 flex items-center justify-center relative">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <div class="absolute bottom-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
            {album.photoCount} photos
          </div>
        </div>
        <div class="px-6 py-5 flex-1">
          <h3 class="text-lg font-medium text-gray-900">{album.title}</h3>
          <p class="text-sm text-gray-500">{album.event?.title || 'No event'}</p>
          <p class="mt-2 text-sm text-gray-700 line-clamp-2">{album.description || 'No description'}</p>
        </div>
        <div class="bg-gray-50 px-6 py-3 flex justify-between items-center">
          <span class="text-xs text-gray-500">Created {formatDate(album.createdAt)}</span>
          <a href="/albums/{album.id}" class="text-sm font-medium text-indigo-600 hover:text-indigo-500">View Gallery &rarr;</a>
        </div>
      </div>
    {:else}
      <div class="col-span-full py-12 text-center bg-white shadow rounded-lg">
        <p class="text-gray-500">No albums found.</p>
      </div>
    {/each}
  </div>
</div>


