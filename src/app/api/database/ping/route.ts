import client from '@/lib/db/client';
import { describeError } from '@/lib/serverError';

export async function GET() {
  try {
    const conn = await client();
    const result = await conn.db('admin').command({ ping: 1 });

    if (result.ok === 1) {
      console.log('Pinged your deployment. Connection successful!');
      return Response.json({ ping: true });
    }

    return Response.json({ ping: false }, { status: 500 });
  } catch (reason) {
    console.error('Ping failed:', describeError(reason));
    return Response.json({ ping: false }, { status: 500 });
  }
}
