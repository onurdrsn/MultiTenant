import { Context } from 'hono';

// Adapter to convert Hono Context to Pages Context
// This allows us to reuse existing Pages Functions logic
export const adapt = (module: any) => {
    return async (c: Context) => {
        const env = c.env;
        const request = c.req.raw;

        // Construct a context object compatible with PagesFunction
        const context = {
            request,
            env,
            params: c.req.param(),
            waitUntil: (promise: Promise<any>) => c.executionCtx.waitUntil(promise),
            next: () => Promise.resolve(new Response(null, { status: 404 })), // Minimal next implementation
            data: {},
            functionPath: c.req.path,
        };

        const method = request.method.toUpperCase();
        let handler = module.onRequest;

        if (method === 'GET' && module.onRequestGet) handler = module.onRequestGet;
        if (method === 'POST' && module.onRequestPost) handler = module.onRequestPost;
        if (method === 'PUT' && module.onRequestPut) handler = module.onRequestPut;
        if (method === 'DELETE' && module.onRequestDelete) handler = module.onRequestDelete;
        if (method === 'PATCH' && module.onRequestPatch) handler = module.onRequestPatch;
        if (method === 'OPTIONS' && module.onRequestOptions) handler = module.onRequestOptions;

        if (!handler) {
            return new Response(JSON.stringify({ error: `Method ${method} not allowed` }), {
                status: 405,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        try {
            return await handler(context);
        } catch (err: any) {
            console.error('Worker Adapter Error:', err);
            return new Response(JSON.stringify({ error: err.message || 'Internal Server Error' }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' }
            });
        }
    };
};
