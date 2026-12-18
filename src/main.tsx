import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { hasClerkConfig } from './lib/clerkConfig'
import './index.css'

const hasClerk = hasClerkConfig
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
