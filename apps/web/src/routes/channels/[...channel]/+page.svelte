<script lang="ts">
  import ChannelTimeline from '../../../components/ChannelTimeline.svelte';
  import { normalizePath } from '../../../data/channels';
  import type { FlatChannel, Message } from '../../../components/types';
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';

  import { page } from '$app/stores';

  export let data: PageData;

  let messages: Message[] = [];

  $: channelPath = normalizePath($page.url.pathname);
  $: ({ ChannelPage } = data);
  $: fetchedChannel = ChannelPage ? $ChannelPage.data?.channelByPath : null;
  $: fetchedMessages = fetchedChannel?.messages;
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

  $: messages = (fetchedMessages?.edges ?? [])
    .map((edge) => {
      if (!edge?.node) return null;
      const { node } = edge;
      const message: Message = {
        id: node.id,
        content: node.content,
        createdAt: node.createdAt,
        author: {
          id: node.author.id,
          username: node.author.username,
          displayName: node.author.displayName,
        },
        attachments: node.attachments.map((a) => ({
          id: a.id,
          label: a.imageKey,
          thumbnailUrl: a.thumbnailUrl,
          imageUrl: a.imageUrl,
          imageKey: a.imageKey,
          mimeType: a.mimeType,
          fileSize: a.fileSize,
        })),
      };
      return message;
    })
    .filter((m): m is Message => m !== null);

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
      await data.ChannelPage.fetch({
        policy: CachePolicy.NetworkOnly,
        variables: { channel: channel.path },
      });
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
