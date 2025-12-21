import { normalizePath } from '../../../data/channels';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
  const segments: string = params.channel ?? '';
  const base = segments.length ? `/channels/${segments}` : '/channels';
  return {
    channelPath: normalizePath(base),
  };
};
