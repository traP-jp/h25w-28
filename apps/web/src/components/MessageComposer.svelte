<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher<{
    submit: { content: string; files: File[] };
  }>();

  let messageText = '';
  let attachedFiles: File[] = [];

  const handleFileChange = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    attachedFiles = Array.from(target.files || []);
  };

  const handleMessageSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!messageText.trim() && attachedFiles.length === 0) {
      return;
    }
    dispatch('submit', { content: messageText, files: attachedFiles });
    messageText = '';
    attachedFiles = [];
    const form = event.currentTarget as HTMLFormElement | null;
    form?.reset?.();
  };
</script>

<form
  class="mt-2 flex flex-col gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4"
  on:submit={handleMessageSubmit}
>
  <label
    class="flex flex-col gap-1 text-sm font-medium text-gray-600"
    for="composer-input"
  >
    <span>Message</span>
    <textarea
      id="composer-input"
      class="min-h-[120px] resize-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm leading-relaxed shadow-inner focus:border-indigo-500 focus:outline-none"
      placeholder="Share a quick update..."
      bind:value={messageText}
    ></textarea>
  </label>

  <div class="flex items-center justify-between text-xs text-gray-500">
    <label class="flex cursor-pointer items-center gap-1">
      <input type="file" class="hidden" on:change={handleFileChange} multiple />
      <span>Attach files</span>
    </label>
    <span>{attachedFiles.length} files attached</span>
  </div>

  <div class="flex justify-end">
    <button
      type="submit"
      class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
    >
      Post
    </button>
  </div>
</form>
