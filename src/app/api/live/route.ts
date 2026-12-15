import { profile } from '@/lib/auth';
import { currentVersion } from '@/lib/database';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  if (!(await profile())) return new Response(null, { status: 401 });
  let stop = () => {};
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let reading = false;
      let last = -1;
      const send = (text: string) => {
        if (!closed) controller.enqueue(encoder.encode(text));
      };
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(interval);
        clearTimeout(deadline);
        request.signal.removeEventListener('abort', close);
        try {
          controller.close();
        } catch {}
      };
      stop = close;
      const check = async () => {
        if (closed || reading) return;
        reading = true;
        try {
          const revision = await currentVersion();
          if (revision !== last) {
            last = revision;
            send('event: revision\ndata: ' + revision + '\n\n');
          }
        } catch {
          close();
        } finally {
          reading = false;
        }
      };
      const interval = setInterval(check, 1100);
      const deadline = setTimeout(close, 23000);
      request.signal.addEventListener('abort', close, { once: true });
      if (request.signal.aborted) {
        close();
        return;
      }
      send('retry: 1500\n: workspace live\n\n');
      void check();
    },
    cancel() {
      stop();
    },
  });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'private, no-cache, no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
