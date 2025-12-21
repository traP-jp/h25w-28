<script lang="ts">
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ AlbumDetail } = data);

  function formatDate(dateStr: any) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString();
  }
</script>

<div class="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
  {#if $AlbumDetail.fetching}
    <div class="flex justify-center py-12">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
    </div>
  {:else if $AlbumDetail.errors}
    <div class="bg-red-50 border-l-4 border-red-400 p-4">
      <p class="text-sm text-red-700">Error loading album.</p>
    </div>
  {:else if $AlbumDetail.data?.album}
    {@const album = $AlbumDetail.data.album}
    
    <div class="mb-6">
      <a href="/albums" class="text-indigo-600 hover:text-indigo-500 font-medium">
        &larr; Back to Albums
      </a>
    </div>

    <div class="bg-white shadow overflow-hidden sm:rounded-lg">
      <div class="px-4 py-5 sm:px-6">
        <h1 class="text-3xl font-bold text-gray-900">{album.title || 'Event Album'}</h1>
        {#if album.event}
          <p class="mt-1 text-sm text-gray-500">
            Album for <a href="/events/{album.event.id}" class="text-indigo-600 hover:underline">{album.event.title}</a>
          </p>
        {/if}
        {#if album.description}
          <p class="mt-2 text-gray-700">{album.description}</p>
        {/if}
      </div>
    </div>

    <!-- Channel Photos Section -->
    {#if album.channelPhotos && album.channelPhotos.length > 0}
      <div class="mt-8">
        <h2 class="text-xl font-semibold text-gray-900 mb-4">Channel Photos ({album.channelPhotos.length})</h2>
        <p class="text-sm text-gray-500 mb-4">Photos posted in the event's related channel</p>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {#each album.channelPhotos as photo}
            <a href={photo.imageUrl} target="_blank" rel="noopener noreferrer" class="group">
              <div class="aspect-square overflow-hidden rounded-lg bg-gray-100 shadow-sm hover:shadow-md transition">
                <img 
                  src={photo.thumbnailUrl} 
                  alt="" 
                  class="w-full h-full object-cover group-hover:opacity-90 transition" 
                  loading="lazy"
                />
              </div>
              <p class="mt-1 text-xs text-gray-500 truncate">{formatDate(photo.uploadedAt)}</p>
            </a>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Uploaded Photos Section -->
    {#if album.photos && album.photos.length > 0}
      <div class="mt-8">
        <h2 class="text-xl font-semibold text-gray-900 mb-4">Uploaded Photos ({album.photos.length})</h2>
        <p class="text-sm text-gray-500 mb-4">Manually uploaded photos</p>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {#each album.photos as photo}
            <a href={photo.imageUrl} target="_blank" rel="noopener noreferrer" class="group">
              <div class="aspect-square overflow-hidden rounded-lg bg-gray-100 shadow-sm hover:shadow-md transition">
                <img 
                  src={photo.thumbnailUrl} 
                  alt={photo.caption || ''} 
                  class="w-full h-full object-cover group-hover:opacity-90 transition" 
                  loading="lazy"
                />
              </div>
              {#if photo.caption}
                <p class="mt-1 text-xs text-gray-700 truncate">{photo.caption}</p>
              {/if}
            </a>
          {/each}
        </div>
      </div>
    {/if}

    <!-- No Photos Message -->
    {#if (!album.photos || album.photos.length === 0) && (!album.channelPhotos || album.channelPhotos.length === 0)}
      <div class="mt-8 text-center py-12 bg-gray-50 rounded-lg">
        <svg xmlns="http://www.w3.org/2000/svg" class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <h3 class="mt-2 text-sm font-medium text-gray-900">No photos yet</h3>
        <p class="mt-1 text-sm text-gray-500">Post images in the related channel or upload photos directly.</p>
      </div>
    {/if}

  {:else}
    <div class="text-center py-12">
      <p class="text-gray-500">Album not found.</p>
    </div>
  {/if}
</div>
