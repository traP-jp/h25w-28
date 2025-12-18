import { HoudiniClient } from '$houdini';

export default new HoudiniClient({
    url: 'http://localhost:4000/graphql',
    fetchParams() {
        return {
            headers: {
                'x-forwarded-user': 'dev-user',
            }
        }
    }
});
