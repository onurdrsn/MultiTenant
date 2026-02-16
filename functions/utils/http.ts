
export function createResponse(data: any, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
    });
}

export async function parseBody<T>(request: Request): Promise<T> {
    try {
        return await request.json();
    } catch (e) {
        throw new Error('Invalid JSON body');
    }
}
