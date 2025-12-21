import type { PageLoadEvent } from './$types';
import type { ChannelPage$input } from '$houdini';

export const _ChannelPageVariables = ({
  params,
}: PageLoadEvent): ChannelPage$input => {
  const segments: string = params.channel ?? '';
  // Use the path from the URL (excluding /channels prefix)
  // If segments is "general", path becomes "/general"
  const path = segments.length ? `/${segments}` : '/general';

  return {
    channel: path,
    channelId: path, // Using path as dummy ID for now
  };
};
