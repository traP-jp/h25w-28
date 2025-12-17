import { houdini } from './$houdini';

export const hooks = {
    // Inject x-forwarded-user for local dev (simulating Reverse Proxy)
    fetchParams({ session, metadata }) {
        return {
            headers: {
                'x-forwarded-user': 'dev-user',
            }
        }
    }
}
