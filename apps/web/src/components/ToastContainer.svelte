<script lang="ts">
  import { toasts } from '../data/toast';
  import { flip } from 'svelte/animate';
  import { fade, fly } from 'svelte/transition';
</script>

<div
  class="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none"
>
  {#each $toasts as toast (toast.id)}
    <div
      animate:flip={{ duration: 300 }}
      in:fly={{ y: 20, duration: 300 }}
      out:fade={{ duration: 200 }}
      class="pointer-events-auto min-w-[300px] max-w-md rounded-lg p-4 shadow-2xl flex items-center justify-between gap-4 border
            {toast.type === 'error'
        ? 'bg-red-600 text-white border-red-700'
        : ''}
            {toast.type === 'success'
        ? 'bg-green-600 text-white border-green-700'
        : ''}
            {toast.type === 'warning'
        ? 'bg-yellow-500 text-black border-yellow-600'
        : ''}
            {toast.type === 'info'
        ? 'bg-blue-600 text-white border-blue-700'
        : ''}"
    >
      <div class="flex-1 font-medium">
        {toast.message}
      </div>
      <button
        on:click={() => toasts.remove(toast.id)}
        class="text-white/80 hover:text-white transition-colors p-1"
        aria-label="Close"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-5 w-5"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fill-rule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clip-rule="evenodd"
          />
        </svg>
      </button>
    </div>
  {/each}
</div>
