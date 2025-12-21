<script lang="ts">
  import { createEventDispatcher, onMount } from 'svelte';
  import type { Message } from './types';
  import MessageComposer from './MessageComposer.svelte';

  export let rootMessage: Message;
  export let replies: Message[] = [];
  export let isOpen = false;

  const dispatch = createEventDispatcher<{
    close: void;
    reply: { content: string; files: File[] };
  }>();

  let repliesContainer: HTMLDivElement;

  function scrollToBottom() {
    if (repliesContainer) {
      repliesContainer.scrollTop = repliesContainer.scrollHeight;
    }
  }

  $: if (replies.length && isOpen) {
    setTimeout(scrollToBottom, 50);
  }

  onMount(() => {
    scrollToBottom();
  });
</script>

{#if isOpen}
  <div
    class="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm lg:hidden"
    on:click={() => dispatch('close')}
    aria-hidden="true"
  ></div>

  <aside
    class="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-gray-200 bg-white shadow-2xl transition-transform duration-300 ease-in-out lg:static lg:flex lg:h-full lg:max-w-md lg:shadow-none"
  >
    <header class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
      <h2 class="text-lg font-bold text-gray-900">スレッド</h2>
      <button
        type="button"
        on:click={() => dispatch('close')}
        class="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
        aria-label="Close thread"
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </header>

    <div class="flex flex-1 flex-col overflow-hidden">
      <!-- Root Message -->
      <div class="border-b border-gray-50 bg-indigo-50/30 px-6 py-5">
        <div class="flex items-center justify-between text-xs text-indigo-600/70 mb-2">
          <span class="font-bold">{rootMessage.author.displayName ?? rootMessage.author.username}</span>
          <span>{new Date(rootMessage.createdAt).toLocaleString('ja-JP')}</span>
        </div>
        <p class="text-sm text-gray-900 whitespace-pre-line font-medium">
          {rootMessage.content}
        </p>
        {#if rootMessage.attachments?.length}
          <div class="mt-3 flex flex-wrap gap-2">
            {#each rootMessage.attachments as attachment}
              <img
                src={attachment.thumbnailUrl}
                alt="attachment"
                class="h-16 w-16 rounded-lg border border-indigo-100 object-cover"
              />
            {/each}
          </div>
        {/if}
      </div>

      <!-- Replies -->
      <div
        bind:this={repliesContainer}
        class="flex-1 space-y-6 overflow-y-auto px-6 py-6"
      >
        {#if replies.length === 0}
          <p class="text-center text-sm text-gray-400 italic py-10">まだ返信はありません。</p>
        {:else}
          <div class="space-y-6">
            {#each replies as reply}
              <div class="group relative">
                <div class="flex items-center justify-between text-xs text-gray-400 mb-1">
                  <span class="font-semibold text-gray-600">{reply.author.displayName ?? reply.author.username}</span>
                  <span>{new Date(reply.createdAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div class="rounded-2xl rounded-tl-none bg-gray-50 px-4 py-3 text-sm text-gray-800">
                  <p class="whitespace-pre-line">{reply.content}</p>
                  {#if reply.attachments?.length}
                    <div class="mt-2 flex flex-wrap gap-2">
                      {#each reply.attachments as attachment}
                        <img
                          src={attachment.thumbnailUrl}
                          alt="attachment"
                          class="h-14 w-14 rounded-md border border-gray-200 object-cover"
                        />
                      {/each}
                    </div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <!-- Reply Composer -->
      <div class="border-t border-gray-100 p-4">
        <MessageComposer
          placeholder="返信を入力..."
          on:submit={(e) => dispatch('reply', e.detail)}
        />
      </div>
    </div>
  </aside>
{/if}
