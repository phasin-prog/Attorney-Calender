/**
 * Clerk Frontend API proxy (Vercel Function) — /__clerk/*
 * forward → https://frontend-api.clerk.dev/*
 * Required headers: Clerk-Proxy-Url, Clerk-Secret-Key, X-Forwarded-For
 * ต้องตั้ง CLERK_SECRET_KEY ใน Vercel Environment Variables (server-side เท่านั้น)
 */
const CLERK_FAPI = 'https://frontend-api.clerk.dev'

function getSecret(): string {
  const g = globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }
  return g.process?.env?.CLERK_SECRET_KEY || ''
}

async function proxy(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const secret = getSecret()
  if (!secret) {
    return new Response(JSON.stringify({ error: 'CLERK_SECRET_KEY is not configured' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    })
  }

  // path ของ Clerk มาจาก query ที่ rewrite มา หรือ header/Path เดิม
  let clerkPath = url.searchParams.get('__clerk_path') || ''
  const originalUrl = req.headers.get('x-vercel-original-url') || req.headers.get('x-original-url') || ''
  if (!clerkPath && originalUrl) {
    try {
      clerkPath = new URL(originalUrl).pathname.replace(/^\/__clerk/, '')
    } catch {
      /* ignore */
    }
  }
  if (!clerkPath) {
    const idx = url.pathname.indexOf('/__clerk')
    if (idx >= 0) clerkPath = url.pathname.slice(idx + '/__clerk'.length)
  }
  clerkPath = '/' + clerkPath.replace(/^\/+/, '')

  const forwardSearch = new URLSearchParams(url.searchParams)
  forwardSearch.delete('__clerk_path')
  const qs = forwardSearch.toString()
  const target = `${CLERK_FAPI}${clerkPath}${qs ? `?${qs}` : ''}`

  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host
  const proto = req.headers.get('x-forwarded-proto') || 'https'
  const proxyOrigin = `${proto}://${host}`
  const headers = new Headers(req.headers)
  headers.delete('host')
  headers.delete('content-length')
  headers.delete('accept-encoding')
  headers.set('Clerk-Proxy-Url', `${proxyOrigin}/__clerk`)
  headers.set('Clerk-Secret-Key', secret)
  const xff = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
  if (xff) headers.set('X-Forwarded-For', xff)

  const init: RequestInit = { method: req.method, headers, redirect: 'manual' }
  if (req.method !== 'GET' && req.method !== 'HEAD') init.body = await req.arrayBuffer()

  try {
    const upstream = await fetch(target, init)
    const resHeaders = new Headers(upstream.headers)
    resHeaders.delete('content-encoding')
    resHeaders.delete('content-length')

    const loc = upstream.headers.get('location')
    if (loc && loc.startsWith(CLERK_FAPI)) {
      resHeaders.set('location', `${proxyOrigin}/__clerk${loc.slice(CLERK_FAPI.length)}`)
    }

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

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
export const OPTIONS = proxy
export const HEAD = proxy
