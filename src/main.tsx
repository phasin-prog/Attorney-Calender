import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

function isChunkLoadError(error: unknown): boolean {
  const text =
    error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '')
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk/i.test(
    text,
  )
}

/** กันจอขาวหลัง deploy ใหม่: ถ้า chunk เก่าหาย ให้ reload ใหม่ครั้งเดียว (กัน reload loop ด้วยเวลา) */
function reloadForChunkOnce(): boolean {
  try {
    const key = 'app-chunk-reload-at'
    const last = Number(sessionStorage.getItem(key) || 0)
    if (Date.now() - last < 30000) return false
    sessionStorage.setItem(key, String(Date.now()))
  } catch {
    /* ignore */
  }
  window.location.reload()
  return true
}

async function hardResetAndReload(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.unregister()))
    }
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    }
    sessionStorage.removeItem('app-chunk-reload-at')
  } catch {
    /* ignore */
  }
  window.location.reload()
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    // ถ้าเป็นปัญหาโหลด chunk (เช่น PWA cache เก่าหลัง deploy) ให้ลอง reload อัตโนมัติ 1 ครั้ง
    if (isChunkLoadError(error)) reloadForChunkOnce()
  }

  render() {
    if (!this.state.error) return this.props.children
    const chunkIssue = isChunkLoadError(this.state.error)
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-iosBg px-5 text-center">
        <div className="ios-card w-full p-5">
          <div className="text-[20px] font-extrabold">โหลดหน้าเว็บไม่สำเร็จ</div>
          <div className="mt-1.5 text-[13px] leading-relaxed text-muted">
            {chunkIssue
              ? 'พบไฟล์เวอร์ชันเก่าค้างอยู่ในcache — กดปุ่มด้านล่างเพื่อล้าง cache และโหลดเวอร์ชันล่าสุด'
              : 'เกิดข้อผิดพลาดในการแสดงผล — กดโหลดใหม่อีกครั้ง'}
          </div>
          {chunkIssue ? (
            <button
              type="button"
              onClick={() => void hardResetAndReload()}
              className="ios-btn mt-4 w-full bg-ink font-bold text-white"
            >
              ล้าง cache และโหลดใหม่
            </button>
          ) : (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ios-btn mt-4 w-full bg-ink font-bold text-white"
            >
              โหลดหน้าใหม่
            </button>
          )}
        </div>
      </div>
    )
  }
}

// กันกรณี chunk load error ถูก throw เป็น unhandled rejection
window.addEventListener('unhandledrejection', (e) => {
  if (isChunkLoadError(e.reason)) reloadForChunkOnce()
})

// เมื่อ Service Worker ตัวใหม่เข้ามาควบคุมหน้า ให้ reload อัตโนมัติ 1 ครั้ง
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) window.location.reload()
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>,
)
