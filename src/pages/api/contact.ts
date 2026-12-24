import type { APIRoute } from 'astro';
import { processContact, postJson } from '../../lib/contact-route';
import { env } from '../../lib/env';
import { allowHit } from '../../lib/rate-limit';

const hits = new Map<string, number[]>();

// Runs on Vercel. The "Start een project" form posts here; n8n mails the request to Flits.
export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  // Five requests per visitor per ten minutes; the form falls back to the mail app on any refusal
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? clientAddress;
  if (!allowHit(hits, ip, Date.now())) return new Response(JSON.stringify({ ok: false, errors: [] }), { status: 429, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response(null, { status: 400 });
  }
  const result = await processContact(data, { webhook: env('N8N_FORM_WEBHOOK_URL'), secret: env('N8N_FORM_SECRET'), post: postJson });
  return new Response(JSON.stringify({ ok: result.status === 200, errors: result.errors ?? [] }), {
    status: result.status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
};
