import { useState, useEffect } from 'react'

export default function Splash({ onFinish }) {
  const [fadeOut, setFadeOut] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setFadeOut(true), 1200)
    const finishTimer = setTimeout(() => onFinish(), 1600)
    return () => {
      clearTimeout(timer)
      clearTimeout(finishTimer)
    }
  }, [onFinish])

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center transition-opacity duration-500 ${
        fadeOut ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundImage: 'url(/img/svg-bg.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Content */}
      <div className="relative z-10 text-center animate-mac-open">
        <h1 className="text-5xl md:text-6xl font-bold text-navy tracking-tight mb-3">
          Sentinel AI
        </h1>
        <p className="text-xl md:text-2xl text-navy/70 font-medium">
          AI Powered SEO/GEO Engine
        </p>
      </div>
    </div>
  )
}
