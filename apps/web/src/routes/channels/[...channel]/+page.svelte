<script lang="ts">
  import ChannelTimeline from '../../../components/ChannelTimeline.svelte';
  import { normalizePath } from '../../../data/channels';
  import type { FlatChannel } from '../../../components/types';
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';

  import { page } from '$app/stores';

  export let data: PageData;

  $: channelPath = normalizePath($page.url.pathname);
  $: ({ ChannelPage } = data);
  $: fetchedChannel = ChannelPage ? $ChannelPage.data?.channelByPath : null;
  $: channel = fetchedChannel
    ? ({
        id: fetchedChannel.id,
        name: fetchedChannel.name,
        path: fetchedChannel.path,
        description: fetchedChannel.description ?? undefined,
        depth: fetchedChannel.depth,
        normalizedPath: normalizePath(fetchedChannel.path),
        parentId: fetchedChannel.parentChannel?.id,
        hasChildren: (fetchedChannel.childChannels?.length ?? 0) > 0,
      } as FlatChannel)
    : undefined;

  $: messages =
    fetchedChannel?.messages.edges.map((edge: any) => ({
      id: edge.node.id,
      content: edge.node.content,
      createdAt: edge.node.createdAt,
      author: edge.node.author ?? {
        id: '',
        username: 'unknown',
        displayName: undefined,
      },
      attachments: edge.node.attachments?.map((attachment: any) => ({
        id: attachment.id,
        label: attachment.imageKey,
        thumbnailUrl: attachment.thumbnailUrl,
        imageUrl: attachment.imageUrl,
        imageKey: attachment.imageKey,
        mimeType: attachment.mimeType,
        fileSize: attachment.fileSize,
      })),
    })) ?? [];

  const postMessageMutation = graphql(`
    mutation PostMessageOnPage($channelId: ID!, $content: String!) {
      postMessage(input: { channelId: $channelId, content: $content }) {
        id
      }
    }
  `);

  async function handlePostMessage(event: CustomEvent<{ content: string }>) {
    if (!channel?.id || !data.ChannelPage) return;
    try {
      await postMessageMutation.mutate({
        channelId: channel.id,
        content: event.detail.content,
      });
      // Refresh messages
      await data.ChannelPage.fetch({ policy: CachePolicy.NetworkOnly });
    } catch (e) {
      console.error(e);
      alert('Failed to post message');
    }
  }
</script>

{#if channel}
  <ChannelTimeline {channel} {messages} on:post={handlePostMessage} />
{:else}
  <section
    class="flex flex-1 items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500"
  >
    <p>
      The requested channel (<code>{channelPath}</code>) was not found.
    </p>
  </section>
{/if}
