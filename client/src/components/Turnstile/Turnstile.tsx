import { useEffect, useRef } from 'react'
import './Turnstile.css'

type TurnstileProps = {
  onVerify: (token: string) => void
  onExpire: () => void
  onError: () => void
}

type TurnstileRenderOptions = {
  sitekey: string
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => void
}

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

function Turnstile({ onVerify, onExpire, onError }: TurnstileProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)

  // Keeps the latest callbacks available without recreating the widget.
  const callbacksRef = useRef({ onVerify, onExpire, onError })

  useEffect(() => {
    callbacksRef.current = { onVerify, onExpire, onError }
  }, [onVerify, onExpire, onError])

  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

  useEffect(() => {
    let isMounted = true

    // Renders the widget once Cloudflare's API is available.
    function renderWidget() {
      if (!isMounted || !containerRef.current || !window.turnstile) {
        return
      }

      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token) => callbacksRef.current.onVerify(token),
          'expired-callback': () => callbacksRef.current.onExpire(),
          'error-callback': () => callbacksRef.current.onError(),
        })
      } catch {
        callbacksRef.current.onError()
      }
    }

    // A missing site key means the widget cannot be initialized.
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

    // The script may already have loaded before this component mounted.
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

    // Removes the widget and its event listeners when the component unmounts.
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

  return <div className="turnstile-container" ref={containerRef} />
}

export default Turnstile
