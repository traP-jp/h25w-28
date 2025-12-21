import { http, HttpResponse } from 'msw';
import { setupWorker } from 'msw/browser';
import { allMessages, channelByPath, channels } from '../data/channels';

// モック用のローカルステート
let mockMessages = [...allMessages];

export const handlers = [
  http.post('http://localhost:4000/graphql', async ({ request }) => {
    const { query, variables } = (await request.json()) as any;

    // ChannelPage Query
    if (query.includes('query ChannelPage')) {
      const path = variables.channel || '/channels/general';
      const channel = channelByPath.get(path);

      if (!channel) {
        return HttpResponse.json({
          data: {
            channelByPath: null,
          },
        });
      }

      const messages = mockMessages
        .filter((m) => m.channelPath === path)
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        )
        .map((m) => ({
          cursor: m.id,
          node: {
            ...m,
            author: m.author,
            attachments: m.attachments || [],
          },
        }));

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

      // channelId から path を特定する
      const targetChannel = channels.find((c) => c.id === channelId);
      const channelPath = targetChannel?.path || '/channels/general';

      const newMessage = {
        id: `msg-${Date.now()}`,
        channelPath, // フィルタリングのために必要
        content,
        createdAt: new Date().toISOString(),
        author: { id: 'user-1', username: 'Maya', displayName: 'Maya' },
        attachments: [],
      };

      // ローカルステートを更新
      mockMessages.push(newMessage);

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
