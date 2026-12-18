import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

const hasClerk = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)
const ClerkRoot = lazy(() => import('./ClerkRoot'))

function Root() {
  const app = <App />
  if (!hasClerk) return app
  return (
    <Suspense fallback={<div className="min-h-dvh bg-iosBg" />}>
      <ClerkRoot>{app}</ClerkRoot>
    </Suspense>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
