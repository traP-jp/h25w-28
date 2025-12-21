<script lang="ts">
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ ExpensesPage } = data);

  const createExpenseMutation = graphql(`
    mutation CreateExpenseOnPage($input: CreateExpenseInput!) {
      createExpense(input: $input) {
        id
        title
      }
    }
  `);

  const generateUploadUrlMutation = graphql(`
    mutation GenerateReceiptUploadUrl($input: GenerateReceiptUploadUrlInput!) {
      generateReceiptUploadUrl(input: $input) {
        uploadUrl
        objectKey
      }
    }
  `);

  let showModal = false;
  let newExpense = {
    title: '',
    amount: 0,
    description: '',
    eventId: '',
  };
  let selectedFile: File | null = null;
  let isUploading = false;
  let dialog: HTMLDialogElement;

  $: if (dialog && showModal) dialog.showModal();
  $: if (dialog && !showModal) dialog.close();

  function formatDate(dateStr: any) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString();
  }

  async function handleCreateExpense() {
    try {
      isUploading = true;
      let receiptImageKey: string | undefined = undefined;

      if (selectedFile) {
        const { data } = await generateUploadUrlMutation.mutate({
          input: {
            filename: selectedFile.name,
            contentType: selectedFile.type,
          },
        });

        if (data?.generateReceiptUploadUrl) {
          const { uploadUrl, objectKey } = data.generateReceiptUploadUrl;

          // Upload to S3
          const uploadRes = await fetch(uploadUrl, {
            method: 'PUT',
            body: selectedFile,
            headers: {
              'Content-Type': selectedFile.type,
            },
          });

          if (!uploadRes.ok) throw new Error('Failed to upload receipt');
          receiptImageKey = objectKey;
        }
      }

      await createExpenseMutation.mutate({
        input: {
          ...newExpense,
          amount: Number(newExpense.amount),
          receiptImageKey,
        },
      });

      showModal = false;
      newExpense = { title: '', amount: 0, description: '', eventId: '' };
      selectedFile = null;
      await ExpensesPage.fetch({ policy: CachePolicy.NetworkOnly });
    } catch (e) {
      console.error(e);
    } finally {
      isUploading = false;
    }
  }
</script>

<div class="space-y-6">
  <div class="flex justify-between items-center">
    <h1 class="text-3xl font-bold text-gray-900">Expenses</h1>
    <button
      on:click={() => (showModal = true)}
      class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
    >
      New Expense
    </button>
  </div>

  <div class="bg-white shadow overflow-hidden sm:rounded-md">
    <ul class="divide-y divide-gray-200">
      {#each $ExpensesPage.data?.expenses || [] as expense}
        <li>
          <div class="px-4 py-4 sm:px-6 hover:bg-gray-50 transition">
            <div class="flex items-center justify-between">
              <div class="flex flex-col">
                <p class="text-sm font-medium text-indigo-600 truncate">
                  {expense.title}
                </p>
                <p class="text-xs text-gray-500">
                  {expense.event?.title || 'No event'}
                </p>
              </div>
              <div class="ml-2 flex-shrink-0 flex items-center space-x-4">
                <span class="text-sm font-bold text-gray-900"
                  >¥{expense.amount.toLocaleString()}</span
                >
                <span
                  class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full
                  {expense.status === 'APPROVED'
                    ? 'bg-green-100 text-green-800'
                    : expense.status === 'PENDING'
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-gray-100 text-gray-800'}"
                >
                  {expense.status}
                </span>
              </div>
            </div>
            <div class="mt-2 sm:flex sm:justify-between">
              <div class="sm:flex">
                <p class="flex items-center text-sm text-gray-500">
                  Submitted by {expense.submittedBy.displayName}
                </p>
              </div>
              <div class="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                <p>{formatDate(expense.createdAt)}</p>
              </div>
            </div>
          </div>
        </li>
      {:else}
        <li class="px-4 py-12 text-center text-gray-500 italic">
          No expenses found.
        </li>
      {/each}
    </ul>
  </div>

  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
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
          Submit New Expense
        </h3>
        <div class="mt-4 space-y-4">
          <div>
            <label for="extitle" class="block text-sm font-medium text-gray-700"
              >Title</label
            >
            <input
              type="text"
              id="extitle"
              bind:value={newExpense.title}
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div>
            <label for="amount" class="block text-sm font-medium text-gray-700"
              >Amount (¥)</label
            >
            <input
              type="number"
              id="amount"
              bind:value={newExpense.amount}
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>
          <div>
            <label for="exdesc" class="block text-sm font-medium text-gray-700"
              >Description</label
            >
            <textarea
              id="exdesc"
              bind:value={newExpense.description}
              rows="2"
              class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            ></textarea>
          </div>
          <div>
            <label for="receipt" class="block text-sm font-medium text-gray-700"
              >Receipt Image</label
            >
            <input
              type="file"
              id="receipt"
              accept="image/*"
              on:change={(e) =>
                (selectedFile = e.currentTarget.files?.[0] || null)}
              class="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </div>
        </div>
      </div>
      <div class="mt-5 sm:mt-6 flex space-x-3">
        <button
          disabled={isUploading}
          on:click={() => (showModal = false)}
          class="flex-1 inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 sm:text-sm disabled:opacity-50"
          >Cancel</button
        >
        <button
          disabled={isUploading}
          on:click={handleCreateExpense}
          class="flex-1 inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 sm:text-sm disabled:opacity-50"
        >
          {isUploading ? 'Uploading...' : 'Submit'}
        </button>
      </div>
    </div>
  </dialog>
</div>

