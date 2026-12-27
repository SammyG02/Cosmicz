import { useEffect, useRef, useState } from 'react'

// The order number as a button that copies it.
export default function OrderNumber({ children: number }) {
  const [result, setResult] = useState('')
  const text = useRef(null)

  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(''), 3000)
    return () => clearTimeout(timer)
  }, [result])

  async function copy() {
    try {
      await navigator.clipboard.writeText(number)
      setResult('Copied')
    } catch {
      // Browsers inside other apps often only allow the older way. If that fails too, the
      // number is left selected.
      window.getSelection().selectAllChildren(text.current)
      setResult(document.execCommand('copy') ? 'Copied' : 'Hold to copy')
    }
  }

  return (
    <div className="order-number">
      <span><span className="muted">Order number</span><strong ref={text}>{number}</strong></span>
      <button type="button" aria-label={`Copy order number ${number}`} onClick={copy}>{result || 'Copy'}</button>
      <span className="unseen" role="status">{result}</span>
    </div>
  )
}
