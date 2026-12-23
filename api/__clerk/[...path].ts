/**
 * Clerk Frontend API proxy (สำหรับ Vercel production)
 * /__clerk/* → https://frontend-api.clerk.dev/* พร้อม header ตามข้อกำหนดของ Clerk
 * ต้องตั้ง CLERK_SECRET_KEY ใน Vercel Environment Variables (ห้ามฝังใน client)
 */
const CLERK_FAPI = 'https://frontend-api.clerk.dev'

async function proxy(req: Request): Promise<Response> {
  const url = new URL(req.url)
  // รองรับทั้ง path เดิม /__clerk/... และ path หลัง rewrite /api/__clerk/...
  const marker = '/__clerk'
  const idx = url.pathname.indexOf(marker)
  const path = idx >= 0 ? url.pathname.slice(idx + marker.length) || '/' : '/'
  const secret = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.CLERK_SECRET_KEY
  if (!secret) {
    return new Response(JSON.stringify({ error: 'CLERK_SECRET_KEY is not configured' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    })
  }

  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host
  const proto = req.headers.get('x-forwarded-proto') || 'https'
  const headers = new Headers(req.headers)
  headers.delete('host')
  headers.delete('content-length')
  headers.set('Clerk-Proxy-Url', `${proto}://${host}/__clerk`)
  headers.set('Clerk-Secret-Key', secret)
  const xff = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
  if (xff) headers.set('X-Forwarded-For', xff)

  const init: RequestInit = { method: req.method, headers, redirect: 'manual' }
  if (req.method !== 'GET' && req.method !== 'HEAD') init.body = await req.arrayBuffer()

  try {
    const upstream = await fetch(`${CLERK_FAPI}${path}${url.search}`, init)
    const resHeaders = new Headers(upstream.headers)
    resHeaders.delete('content-encoding')
    resHeaders.delete('content-length')
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: resHeaders,
    })
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'proxy error' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    })
  }
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as OPTIONS,
  proxy as HEAD,
}
