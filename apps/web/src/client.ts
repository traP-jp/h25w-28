import { HoudiniClient } from '$houdini';
import { subscription } from '$houdini/plugins';
import { createClient } from 'graphql-sse';
import { toasts } from './data/toast';

export default new HoudiniClient({
  url: 'http://localhost:4000/graphql',
  fetchParams() {
    return {
      headers: {
        'Accept': 'application/graphql-response+json, application/json',
        'Content-Type': 'application/json',
        'apollo-require-preflight': 'true',
        'x-forwarded-user': 'dev-user',
      },
    };
  },
  plugins: [
    subscription(() => createClient({
      url: 'http://localhost:4000/graphql',
      headers: {
        'Accept': 'text/event-stream, application/graphql-response+json, application/json',
        'Content-Type': 'application/json',
        'apollo-require-preflight': 'true',
        'x-forwarded-user': 'dev-user',
      },
    })),
  ],
  throwOnError: {
    operations: ['all'],
    error: (errors) => {
      const message = errors.map((err) => err.message).join('. ');
      if (typeof window !== 'undefined') {
        toasts.error(message);
      }
      return new Error(message);
    },
  },
});
