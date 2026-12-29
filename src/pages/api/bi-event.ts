import type { APIRoute } from 'astro';
import { biEvents } from '@wix/app-management';
import { auth } from '@wix/essentials';
import { normalizeBiEventInput } from '../../lib/bi-events';
import { requireDashboardUser } from '../../server/request-auth';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export const POST: APIRoute = async ({ request }) => {
  // Only an authenticated dashboard user may report app usage. Elevation is
  // performed after this check; it must never be granted by a caller's input.
  try {
    await requireDashboardUser();
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN') {
      return json({ error: 'Forbidden' }, 403);
    }
    return json({ error: 'Unauthorized' }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const event = normalizeBiEventInput(body);
  if (!event) return json({ error: 'Unsupported BI event' }, 400);

  try {
    // Use the Wix-managed SDK and current app-instance context. A dashboard
    // user's incoming authorization header is not an app OAuth credential.
    const sendBiEvent = auth.elevate(biEvents.sendBiEvent);
    await sendBiEvent(event);
    return json({ ok: true });
  } catch {
    // Do not expose SDK errors containing request details or credentials.
    console.warn('RentalFlow BI event could not be accepted by Wix.');
    return json({ error: 'Unable to send BI event' }, 502);
  }
};
