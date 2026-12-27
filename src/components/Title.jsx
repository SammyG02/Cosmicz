import { shop } from '../shop.js'

// React moves <title> into the document head.
export default function Title({ children }) {
  return <title>{children ? `${children} | ${shop.name}` : shop.name}</title>
}
