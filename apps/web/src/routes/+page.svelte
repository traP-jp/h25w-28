<script lang="ts">
  import type { PageData } from './$houdini';

  export let data: PageData;
  $: ({ Users } = data);
</script>

<h1>Proxima Federation</h1>

{#if $Users.fetching}
  <p>Loading...</p>
{:else if $Users.errors}
  <p>Error: {JSON.stringify($Users.errors)}</p>
{:else}
  <ul>
    {#each $Users.data?.users || [] as user}
      <li>{user.name} ({user.email})</li>
    {/each}
  </ul>
{/if}
