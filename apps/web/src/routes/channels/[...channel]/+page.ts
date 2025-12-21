import { normalizePath } from '../../../data/channels';
import type { PageLoadEvent } from './$types';
import type { PageLoad } from './$houdini';
import type { ChannelPage$input } from '$houdini';

export const _ChannelPageVariables = ({
  params,
}: PageLoadEvent): ChannelPage$input => {
  const segments: string = params.channel ?? '';
  const base = segments.length ? `/channels/${segments}` : '/channels';
  return {
    channel: normalizePath(base),
  };
};

export const load: PageLoad = ({ params }) => {
  const segments: string = params.channel ?? '';
  const base = segments.length ? `/channels/${segments}` : '/channels';
  return {
    channelPath: normalizePath(base),
  };
};
