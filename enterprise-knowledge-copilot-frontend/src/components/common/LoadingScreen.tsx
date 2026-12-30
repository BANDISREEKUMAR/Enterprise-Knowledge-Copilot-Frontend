import { useEffect, useState } from 'react'

type LoadingScreenProps = {
  label?: string
  fullPage?: boolean
  delayMs?: number
  className?: string
  compact?: boolean
}

export function LoadingScreen({ label = 'Loading...', fullPage = false, delayMs = 250, className = '', compact = false }: LoadingScreenProps) {
  const [visible, setVisible] = useState(delayMs <= 0)

  useEffect(() => {
    if (delayMs <= 0) return
    const timer = window.setTimeout(() => setVisible(true), delayMs)
    return () => window.clearTimeout(timer)
  }, [delayMs])

  if (!visible) return null

  const imageClass = compact ? 'h-10 w-10 object-contain sm:h-12 sm:w-12' : 'h-16 w-16 object-contain sm:h-20 sm:w-20'

  return (
    <div className={fullPage ? `flex min-h-screen items-center justify-center bg-background px-6 ${className}` : `flex items-center justify-center px-6 ${compact ? 'py-4 min-h-0' : 'py-10 min-h-[40vh]'} ${className}`}>
      <div className={`flex flex-col items-center text-center ${compact ? 'gap-2' : 'gap-4'}`}>
        <div className={`rounded-2xl border bg-card/70 shadow-sm ${compact ? 'p-2' : 'p-4'}`}>
          <img
            src="/assets/branding/app-loader.gif"
            alt=""
            aria-hidden="true"
            className={`${imageClass} motion-reduce:hidden`}
          />
          <img
            src="/assets/branding/app-logo.png"
            alt=""
            aria-hidden="true"
            className={`hidden ${imageClass} motion-reduce:block`}
          />
        </div>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">{label}</p>
      </div>
    </div>
  )
}
