// vinext reads the request CSP when rendering its own inline bootstrap and streamed scripts.
// Supply that nonce to the two layout scripts as well. Never trust a caller-provided nonce
// or grant a nonce to arbitrary markup after rendering.
export async function renderWithNonce(request: Request, render: (input: Request) => Promise<Response>) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const headers = new Headers(request.headers);
  const scripts = `script-src 'self' 'nonce-${nonce}'`;
  headers.set('x-optionflow-nonce', nonce);
  headers.set('Content-Security-Policy', scripts);
  headers.delete('Content-Security-Policy-Report-Only');
  const page = await render(new Request(request, { headers }));
  if (!/^text\/html(?:;|$)/i.test(page.headers.get('Content-Type') ?? '')) return page;

  const result = new Response(page.body, page);
  const policy = page.headers.get('Content-Security-Policy') ?? "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
  const directives = policy.split(';').map(part => part.trim()).filter(part => part && !/^script-src(?:\s|$)/i.test(part));
  result.headers.set('Content-Security-Policy', [...directives, scripts].join('; '));
  result.headers.set('Cache-Control', 'private, no-store');
  result.headers.delete('ETag');
  return result;
}
