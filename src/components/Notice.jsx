import { useEffect } from 'react'
import { Link } from 'react-router'
import { useBag } from '../bag.jsx'

export default function Notice() {
  const { notice, dismiss } = useBag()
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(dismiss, 5000)
    return () => clearTimeout(timer)
  }, [notice, dismiss])
  return (
    <div className="toast" role="status">
      {notice && <div key={notice.id}><span>{notice.text}</span><Link to="/bag" onClick={dismiss}>View bag</Link></div>}
    </div>
  )
}
