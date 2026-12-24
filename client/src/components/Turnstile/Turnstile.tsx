import { useEffect, useRef, useState } from 'react'
import './Turnstile.css'

type TurnstileProps = {
  shouldExecute: boolean
  onVerify: (token: string) => void
  onExpire: () => void
  onError: () => void
}

type TurnstileRenderOptions = {
  sitekey: string
  size: 'invisible'
  execution: 'execute'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': (errorCode: number) => void
}

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  execute: (widgetId: string) => void
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

function Turnstile({
  shouldExecute,
  onVerify,
  onExpire,
  onError,
}: TurnstileProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const [isReady, setIsReady] = useState(false)

  // Keeps the latest callbacks available without recreating the widget.
  const callbacksRef = useRef({ onVerify, onExpire, onError })

  useEffect(() => {
    callbacksRef.current = { onVerify, onExpire, onError }
  }, [onVerify, onExpire, onError])

  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

  // Resets the widget so another verification attempt can be made.
  function resetWidget() {
    if (!widgetIdRef.current || !window.turnstile) {
      return
    }

    try {
      window.turnstile.reset(widgetIdRef.current)
    } catch {
      // Ignore reset errors if the widget is already unavailable.
    }
  }

  useEffect(() => {
    let isMounted = true

    // Renders the invisible widget once Cloudflare's API is available.
    function renderWidget() {
      if (!isMounted || !containerRef.current || !window.turnstile) {
        return
      }

      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          size: 'invisible',
          execution: 'execute',
          callback: (token) => callbacksRef.current.onVerify(token),
          'expired-callback': () => {
            resetWidget()
            callbacksRef.current.onExpire()
          },
          'error-callback': (errorCode) => {
            console.error('Turnstile error:', errorCode)
            resetWidget()
            callbacksRef.current.onError()
          },
        })

        setIsReady(true)
      } catch {
        callbacksRef.current.onError()
      }
    }

    if (!siteKey) {
      callbacksRef.current.onError()
      return
    }

    const script = document.querySelector<HTMLScriptElement>(
      'script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]',
    )

    if (!script) {
      callbacksRef.current.onError()
      return
    }

    const turnstileScript = script

    if (window.turnstile) {
      renderWidget()
    } else if (turnstileScript.dataset.loadFailed === 'true') {
      callbacksRef.current.onError()
    } else {
      turnstileScript.addEventListener('load', renderWidget)
      turnstileScript.addEventListener('error', handleScriptError)
    }

    function handleScriptError() {
      turnstileScript.dataset.loadFailed = 'true'
      callbacksRef.current.onError()
    }

    return () => {
      isMounted = false
      turnstileScript.removeEventListener('load', renderWidget)
      turnstileScript.removeEventListener('error', handleScriptError)

      if (widgetIdRef.current) {
        try {
          window.turnstile?.remove(widgetIdRef.current)
        } catch {
          // Ignore cleanup errors if the widget is already unavailable.
        } finally {
          widgetIdRef.current = null
        }
      }
    }
  }, [siteKey])

  // Executes verification when requested by the parent component.
  useEffect(() => {
    if (
      !shouldExecute ||
      !isReady ||
      !widgetIdRef.current ||
      !window.turnstile
    ) {
      return
    }

    try {
      window.turnstile.execute(widgetIdRef.current)
    } catch {
      resetWidget()
      callbacksRef.current.onError()
    }
  }, [shouldExecute, isReady])

  return <div className="turnstile-container" ref={containerRef} />
}

export default Turnstile
