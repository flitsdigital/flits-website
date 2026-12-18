import type { APIRoute } from 'astro';
import { env } from '../../lib/env';

// Runs on Vercel. The dev-mode bug button (FeedbackButton.astro) posts here; each report becomes a GitHub issue.
export const prerender = false;

const REPO = 'flitsdigital/flits-website';
// Screenshots go on their own branch, so main's history and deploys stay clean (vercel.json skips this branch)
const BRANCH = 'feedback-screenshots';

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const POST: APIRoute = async ({ request }) => {
  // Same switch as the button: with the button off, nobody can file issues through this endpoint
  if (!import.meta.env.DEV && import.meta.env.PUBLIC_FEEDBACK !== 'true') return json({ ok: false }, 404);
  const token = env('GITHUB_FEEDBACK_TOKEN');
  if (!token) return json({ ok: false, error: 'GITHUB_FEEDBACK_TOKEN ontbreekt' }, 503);

  let input: { message?: unknown; url?: unknown; viewport?: unknown; userAgent?: unknown; screenshot?: unknown };
  try {
    input = await request.json();
  } catch {
    return json({ ok: false }, 400);
  }
  const message = typeof input.message === 'string' ? input.message.trim().slice(0, 5000) : '';
  const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 500) : '');
  const prefix = 'data:image/jpeg;base64,';
  const screenshot = typeof input.screenshot === 'string' && input.screenshot.startsWith(prefix) ? input.screenshot.slice(prefix.length) : '';
  if (!message) return json({ ok: false, error: 'Beschrijving ontbreekt' }, 400);

  const gh = (path: string, method = 'GET', body?: unknown) =>
    fetch(`https://api.github.com/repos/${REPO}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'flits-feedback' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  // The screenshot's URL is known up front, so the upload and the issue run at the same time
  const file = `feedback/${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
  const image = screenshot ? `![screenshot](https://raw.githubusercontent.com/${REPO}/${BRANCH}/${file})` : '_Geen screenshot._';
  const upload = async () => {
    if (!screenshot) return true;
    const put = () => gh(`/contents/${file}`, 'PUT', { message: 'Feedback screenshot [skip ci]', content: screenshot, branch: BRANCH });
    let res = await put();
    if (res.status === 404 || res.status === 422) {
      // First report: the screenshot branch doesn't exist yet, so branch it off main
      const main = await gh('/git/ref/heads/main').then((r) => r.json());
      await gh('/git/refs', 'POST', { ref: `refs/heads/${BRANCH}`, sha: main.object?.sha });
      res = await put();
    }
    return res.ok;
  };

  const url = str(input.url);
  const title = message.split('\n')[0].slice(0, 80);
  const body = (img: string) => [message, '', img, '', '---', `**Pagina:** ${url}`, `**Viewport:** ${str(input.viewport)}`, `**Browser:** ${str(input.userAgent)}`].join('\n');
  const [uploaded, issue] = await Promise.all([upload(), gh('/issues', 'POST', { title, body: body(image), labels: ['feedback'] })]);
  if (!issue.ok) return json({ ok: false, error: `GitHub ${issue.status}` }, 502);
  const { html_url, number } = await issue.json();
  if (!uploaded) await gh(`/issues/${number}`, 'PATCH', { body: body('_Screenshot uploaden mislukt._') });
  return json({ ok: true, url: html_url }, 200);
};
