import { MAX } from '../shop.js'

export default function Quantity({ value, onChange, name, min = 1 }) {
  return (
    <div className="quantity" role="group" aria-label={`Quantity of ${name}`}>
      <button type="button" aria-label="One less" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <span aria-live="polite">{value}</span>
      <button type="button" aria-label="One more" disabled={value >= MAX} onClick={() => onChange(value + 1)}>+</button>
    </div>
  )
}
