<script lang="ts">
  import ChannelTimeline from '../../../components/ChannelTimeline.svelte';
  import { channelByPath, getMessagesForChannel } from '../../../data/channels';
  import type { FlatChannel } from '../../../components/types';

  export let data: { channelPath: string };

  $: channel = channelByPath.get(data.channelPath) as FlatChannel | undefined;
  $: messages = getMessagesForChannel(data.channelPath);
</script>

{#if channel}
  <ChannelTimeline {channel} {messages} />
{:else}
  <section
    class="flex flex-1 items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500"
  >
    <p>
      The requested channel (<code>{data.channelPath}</code>) was not found.
    </p>
  </section>
{/if}
