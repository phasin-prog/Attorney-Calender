import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// เมื่อ Service Worker ตัวใหม่เข้ามาควบคุมหน้า ให้ reload อัตโนมัติ 1 ครั้ง
// (กันปัญหา PWA ค้าง JS เวอร์ชันเก่าหลัง deploy)
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) window.location.reload()
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
