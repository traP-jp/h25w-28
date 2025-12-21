<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { FlatChannel, Message } from './types';
  import MessageComposer from './MessageComposer.svelte';

  export let channel: FlatChannel | undefined;
  export let messages: Message[] = [];

  const dispatch = createEventDispatcher<{
    post: { content: string; files: File[] };
    thread: { message: Message };
  }>();
</script>

<section
  class="flex flex-1 flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-lg shadow-gray-900/5"
>
  <header class="border-b border-gray-100 px-6 py-5">
    <div class="flex items-center justify-between gap-3">
      <div>
        <p
          class="text-xs font-semibold uppercase tracking-wide text-indigo-600"
        >
          Channel
        </p>
        <h1 class="text-2xl font-bold text-gray-900">
          {channel?.name ?? 'Select a channel'}
        </h1>
      </div>
      {#if channel?.description}
        <span
          class="text-xs font-semibold uppercase tracking-wide text-gray-400"
        >
          {channel.description}
        </span>
      {/if}
    </div>
    <p class="mt-2 text-xs text-gray-400">
      Every channel keeps the last 5 levels of nesting and mirrors the URL.
    </p>
  </header>

  <div class="flex flex-1 flex-col px-6 py-6 space-y-6 overflow-y-auto">
    {#if messages.length === 0}
      <p class="text-sm text-gray-500 italic">まだメッセージがありません。</p>
    {:else}
      <ul class="space-y-5">
        {#each messages as message}
          <li
            class="space-y-2 border-b border-gray-100 pb-4 last:border-none last:pb-0"
          >
            <div
              class="flex items-center justify-between text-xs text-gray-400"
            >
              <span
                >{message.author.displayName ?? message.author.username}</span
              >
              <span>
                {new Date(message.createdAt).toLocaleString('ja-JP', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>
            <p class="text-sm text-gray-900 whitespace-pre-line">
              {message.content}
            </p>
            {#if message.attachments?.length}
              <div class="flex flex-wrap gap-3">
                {#each message.attachments as attachment}
                  <figure class="flex flex-col gap-1 text-[11px] text-gray-500">
                    <img
                      src={attachment.thumbnailUrl}
                      alt={attachment.label ??
                        attachment.imageKey ??
                        'attachment'}
                      class="h-20 w-20 rounded-lg border border-gray-200 object-cover"
                      loading="lazy"
                    />
                    <figcaption class="truncate">
                      {attachment.label ?? attachment.imageKey ?? 'attachment'}
                    </figcaption>
                  </figure>
                {/each}
              </div>
            {/if}

            <div class="pt-1">
              <button
                type="button"
                on:click={() => dispatch('thread', { message })}
                class="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
                aria-label="{message.threadReplyCount} replies"
              >
                <svg
                  class="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.444 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 0 1-.923 1.785 0.5 0 0 0 .584.773 8.243 8.243 0 0 0 2.223-1.447 5.135 5.135 0 0 0 1.257.168Z"
                  />
                </svg>
                <span>
                  {message.threadReplyCount > 0
                    ? `${message.threadReplyCount}件の返信`
                    : '返信する'}
                </span>
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  <MessageComposer on:submit={(e) => dispatch('post', e.detail)} />
</section>
