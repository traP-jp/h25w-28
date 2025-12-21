<script lang="ts">
  import ChannelTimeline from '../../../components/ChannelTimeline.svelte';
  import { normalizePath } from '../../../data/channels';
  import type { FlatChannel, Message } from '../../../components/types';
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';
  import { MessagePostedStore } from '$houdini';

  import { page } from '$app/stores';

  export let data: PageData;

  let messages: Message[] = [];

  // Initialize subscription store
  const messagePostedSubscription = new MessagePostedStore();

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

  // Start subscription when channel changes
  $: if (channel?.id) {
    // Start subscription - Houdini handles cleanup automatically
    messagePostedSubscription.listen({ channelId: channel.id });
  }

  // Handle incoming messages from subscription
  $: if ($messagePostedSubscription.data?.messagePosted) {
    const newMsg = $messagePostedSubscription.data.messagePosted;
    // Check if message already exists
    if (!messages.some((m) => m.id === newMsg.id)) {
      const message: Message = {
        id: newMsg.id,
        content: newMsg.content,
        createdAt: newMsg.createdAt,
        author: {
          id: newMsg.author.id,
          username: newMsg.author.username,
          displayName: newMsg.author.displayName,
        },
        attachments: newMsg.attachments?.map((a) => ({
          id: a.id,
          label: a.imageKey,
          thumbnailUrl: a.thumbnailUrl,
          imageUrl: a.imageUrl,
          imageKey: a.imageKey,
          mimeType: a.mimeType,
          fileSize: a.fileSize,
        })) ?? [],
      };
      messages = [...messages, message];
    }
  }

  /* eslint-disable @typescript-eslint/no-unused-vars */
  const postMessageMutation = graphql(`
    mutation PostMessageOnPage($channelId: ID!, $content: String!, $attachmentKeys: [String!]) {
      postMessage(input: { channelId: $channelId, content: $content, attachmentKeys: $attachmentKeys }) {
        id
      }
    }
  `);

  const generateUploadUrlMutation = graphql(`
    mutation GenerateUploadUrlOnPage($input: AttachmentUploadInput!) {
      generateMessageAttachmentUploadUrl(input: $input) {
        uploadUrl
        objectKey
      }
    }
  `);

  async function handlePostMessage(event: CustomEvent<{ content: string; files: File[] }>) {
    if (!channel?.id || !data.ChannelPage) return;
    
    const { content, files } = event.detail;
    const attachmentKeys: string[] = [];

    try {
      // 1. Upload files
      if (files && files.length > 0) {
        for (const file of files) {
          const result = await generateUploadUrlMutation.mutate({
            input: {
              filename: file.name,
              contentType: file.type || 'application/octet-stream',
              fileSize: file.size,
            },
          });

          if (result.data?.generateMessageAttachmentUploadUrl) {
            const { uploadUrl, objectKey } = result.data.generateMessageAttachmentUploadUrl;
            
            // Upload to S3 directly
            const uploadRes = await fetch(uploadUrl, {
              method: 'PUT',
              body: file,
              headers: {
                'Content-Type': file.type || 'application/octet-stream',
              },
            });

            if (!uploadRes.ok) {
              console.error('Failed to upload file:', await uploadRes.text());
              continue;
            }
            
            attachmentKeys.push(objectKey);
          }
        }
      }

      // 2. Post message
      await postMessageMutation.mutate({
        channelId: channel.id,
        content: content,
        attachmentKeys: attachmentKeys.length > 0 ? attachmentKeys : undefined,
      });

      // Refresh messages
      await data.ChannelPage.fetch({
        policy: CachePolicy.NetworkOnly,
        variables: { channel: channel.path },
      });
    } catch (e) {
      console.error(e);
      alert('Failed to send message: ' + (e as Error).message);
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
