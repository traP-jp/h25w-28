import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import {
  allMessages,
  channelByPath,
  channels,
  getMessagesForChannel,
  normalizePath,
} from '../data/channels';

export const handlers = [
  http.post('http://localhost:4000/graphql', async ({ request }) => {
    const { query, variables } = (await request.json()) as any;
    console.log('MSW Request:', { query: query.split('\n')[0], variables });

    // ChannelPage Query
    if (query.includes('query ChannelPage')) {
      let path = variables.channel || '';
      if (!path) {
        path = '/channels/general';
      }

      // Ensure path starts with /channels if it's not root
      if (path !== '/' && !path.startsWith('/channels')) {
        path = '/channels' + (path.startsWith('/') ? '' : '/') + path;
      }

      const normalizedPath = normalizePath(path);
      const channel = channelByPath.get(normalizedPath);

      console.log('ChannelPage Query:', {
        original: variables.channel,
        corrected: path,
        normalized: normalizedPath,
        found: !!channel,
      });

      if (!channel) {
        return HttpResponse.json({
          data: {
            channelByPath: null,
          },
        });
      }

      const messages = getMessagesForChannel(normalizedPath).map((m) => ({
        cursor: m.id,
        node: {
          id: m.id,
          content: m.content,
          createdAt: m.createdAt,
          author: m.author,
          attachments: (m.attachments || []).map((a: any) => ({
            id: a.id,
            imageKey: a.label || a.imageKey || 'unknown',
            imageUrl: a.imageUrl || a.thumbnailUrl,
            thumbnailUrl: a.thumbnailUrl,
            mimeType: a.mimeType || 'image/png',
            fileSize: a.fileSize || 1024,
          })),
        },
      }));
      console.log('Returning messages count:', messages.length);

      const parentChannel = channel.parentId
        ? channels.find((c) => c.id === channel.parentId)
        : null;

      const childChannels = channels.filter((c) => c.parentId === channel.id);

      return HttpResponse.json({
        data: {
          channelByPath: {
            id: channel.id,
            name: channel.name,
            description: channel.description,
            path: channel.path,
            depth: channel.depth,
            messageCount: messages.length,
            lastActivity: messages[messages.length - 1]?.node.createdAt || null,
            parentChannel: parentChannel
              ? {
                  id: parentChannel.id,
                  name: parentChannel.name,
                  path: parentChannel.path,
                }
              : null,
            childChannels: childChannels.map((c) => ({
              id: c.id,
              name: c.name,
              path: c.path,
              depth: c.depth,
            })),
            messages: {
              edges: messages,
            },
          },
        },
      });
    }

    // PostMessage Mutation
    if (query.includes('mutation PostMessageOnPage')) {
      const { channelId, content } = variables.input || variables;
      const channel = channels.find((c) => c.id === channelId);
      console.log('PostMessage Mutation:', {
        channelId,
        content,
        foundPath: channel?.path,
      });

      const newMessage = {
        id: `msg-${Date.now()}`,
        channelPath: channel?.path || '/channels/general',
        content,
        createdAt: new Date().toISOString(),
        author: { id: 'user-1', username: 'Maya', displayName: 'Maya' },
        attachments: [],
      };

      allMessages.push(newMessage);
      console.log(
        'Added new message to allMessages. Total count:',
        allMessages.length
      );

      return HttpResponse.json({
        data: {
          postMessage: {
            id: newMessage.id,
          },
        },
      });
    }

    return HttpResponse.json({ data: {} });
  }),
];

export const worker = setupWorker(...handlers);
