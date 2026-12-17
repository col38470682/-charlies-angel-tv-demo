import { bindShieldInstallation } from './angel-shield-installation.mjs';
import app from './dist/server/index.js';

export default {
  async fetch(request, env, ctx) {
    const identity = await ctx.access?.getIdentity();
    const email = identity?.email?.trim().toLowerCase();

    if (!email) {
      return new Response('Connexion Cloudflare Access requise.', {
        status: 403,
        headers: {'Cache-Control': 'no-store'}
      });
    }

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
    const accountId = Array.from(new Uint8Array(digest), byte =>
      byte.toString(16).padStart(2, '0')
    ).join('');

    const headers = new Headers(request.headers);
    for (const name of [...headers.keys()]) {
      if (name.startsWith('oai-authenticated-user-') || name === 'x-angel-shield-installation') headers.delete(name);
    }
    headers.set('oai-authenticated-user-id', accountId);
    headers.set('oai-authenticated-user-email', email);
    headers.set('oai-authenticated-user-provider', 'cloudflare-access');

    const installation = await bindShieldInstallation(request, env, accountId);
    if (installation.key) headers.set('x-angel-shield-installation', installation.key);
    const response = await app.fetch(new Request(request, {headers}), env, ctx);
    if (!installation.cookie) return response;
    const responseHeaders = new Headers(response.headers);
    responseHeaders.append('Set-Cookie', installation.cookie);
    responseHeaders.set('Cache-Control', 'private, no-store');
    return new Response(response.body, {status: response.status, statusText: response.statusText, headers: responseHeaders});
  }
};
