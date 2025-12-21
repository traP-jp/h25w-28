import { HoudiniClient } from '$houdini';
import { toasts } from './data/toast';

export default new HoudiniClient({
  url: 'http://localhost:4000/graphql',
  fetchParams() {
    return {
      headers: {
        'x-forwarded-user': 'dev-user',
      },
    };
  },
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
