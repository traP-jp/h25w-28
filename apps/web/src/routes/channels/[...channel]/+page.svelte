<script lang="ts">
  import ChannelTimeline from '../../../components/ChannelTimeline.svelte';
  import ThreadView from '../../../components/ThreadView.svelte';
  import { normalizePath } from '../../../data/channels';
  import type { FlatChannel, Message } from '../../../components/types';
  import { graphql, CachePolicy } from '$houdini';
  import type { PageData } from './$houdini';
  import { MessagePostedStore, ThreadReplyPostedStore } from '$houdini';

  import { page } from '$app/stores';

  export let data: PageData;

  let messages: Message[] = [];
  let currentThreadRoot: Message | null = null;
  let threadReplies: Message[] = [];

  // Initialize subscription stores
  const messagePostedSubscription = new MessagePostedStore();
  const threadReplyPostedSubscription = new ThreadReplyPostedStore();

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
        isThreadRoot: node.isThreadRoot,
        threadReplyCount: node.threadReplyCount,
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
      isThreadRoot: newMsg.isThreadRoot,
      threadReplyCount: newMsg.threadReplyCount,
    };
    messages = [...messages, message];
    }
  }

  // Start thread subscription when root changes
  $: if (currentThreadRoot?.id) {
    threadReplyPostedSubscription.listen({
      parentMessageId: currentThreadRoot.id,
    });
  }

  // Handle incoming thread replies from subscription
  $: if ($threadReplyPostedSubscription.data?.threadReplyPosted) {
    const newReply = $threadReplyPostedSubscription.data.threadReplyPosted;
    if (!threadReplies.some((m) => m.id === newReply.id)) {
      const reply: Message = {
        id: newReply.id,
        content: newReply.content,
        createdAt: newReply.createdAt,
        author: {
          id: newReply.author.id,
          username: newReply.author.username,
          displayName: newReply.author.displayName,
        },
        attachments:
          newReply.attachments?.map((a) => ({
            id: a.id,
            label: a.imageKey,
            thumbnailUrl: a.thumbnailUrl,
            imageUrl: a.imageUrl,
            imageKey: a.imageKey,
            mimeType: a.mimeType,
            fileSize: a.fileSize,
          })) ?? [],
        isThreadRoot: newReply.isThreadRoot,
        threadReplyCount: newReply.threadReplyCount,
      };
      threadReplies = [...threadReplies, reply];

      // Update reply count in main timeline
      messages = messages.map((m) =>
        m.id === currentThreadRoot?.id
          ? { ...m, threadReplyCount: m.threadReplyCount + 1 }
          : m
      );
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

  const threadRepliesQuery = graphql(`
    query ThreadRepliesOnPage($parentMessageId: ID!) {
      threadReplies(parentMessageId: $parentMessageId, first: 100) {
        edges {
          node {
            id
            content
            createdAt
            author {
              id
              displayName
              username
            }
            attachments {
              id
              imageKey
              imageUrl
              thumbnailUrl
              mimeType
              fileSize
            }
            isThreadRoot
            threadReplyCount
          }
        }
      }
    }
  `);

  const replyToThreadMutation = graphql(`
    mutation ReplyToThreadOnPage($input: ReplyToThreadInput!) {
      replyToThread(input: $input) {
        id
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

  async function handleOpenThread(event: CustomEvent<{ message: Message }>) {
    const { message } = event.detail;
    currentThreadRoot = message;
    threadReplies = [];

    const result = await threadRepliesQuery.fetch({
      variables: { parentMessageId: message.id },
      policy: CachePolicy.NetworkOnly,
    });

    if (result.data?.threadReplies) {
      threadReplies = result.data.threadReplies.edges
        .map((edge) => {
          if (!edge?.node) return null;
          const { node } = edge;
          return {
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
            isThreadRoot: node.isThreadRoot,
            threadReplyCount: node.threadReplyCount,
          } as Message;
        })
        .filter((m): m is Message => m !== null);
    }
  }

  async function handleReplyToThread(
    event: CustomEvent<{ content: string; files: File[] }>
  ) {
    if (!currentThreadRoot?.id) return;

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
            const { uploadUrl, objectKey } =
              result.data.generateMessageAttachmentUploadUrl;

            const uploadRes = await fetch(uploadUrl, {
              method: 'PUT',
              body: file,
              headers: {
                'Content-Type': file.type || 'application/octet-stream',
              },
            });

            if (!uploadRes.ok) continue;
            attachmentKeys.push(objectKey);
          }
        }
      }

      // 2. Reply to thread
      await replyToThreadMutation.mutate({
        input: {
          parentMessageId: currentThreadRoot.id,
          content: content,
          attachmentKeys: attachmentKeys.length > 0 ? attachmentKeys : undefined,
        },
      });

      // We don't necessarily need to manually fetch here if subscriptions work,
      // but it's safer for UI responsiveness.
    } catch (e) {
      console.error(e);
      alert('Failed to send reply: ' + (e as Error).message);
    }
  }
</script>

{#if channel}
  <div class="flex h-full gap-6 overflow-hidden">
    <div class="flex flex-1 flex-col overflow-hidden">
      <ChannelTimeline
        {channel}
        {messages}
        on:post={handlePostMessage}
        on:thread={handleOpenThread}
      />
    </div>

    {#if currentThreadRoot}
      <ThreadView
        rootMessage={currentThreadRoot}
        replies={threadReplies}
        isOpen={!!currentThreadRoot}
        on:close={() => (currentThreadRoot = null)}
        on:reply={handleReplyToThread}
      />
    {/if}
  </div>
{:else}
  <section
    class="flex flex-1 items-center justify-center rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500"
  >
    <p>
      The requested channel (<code>{channelPath}</code>) was not found.
    </p>
  </section>
{/if}
