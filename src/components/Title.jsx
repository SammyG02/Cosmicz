import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { shop } from '../shop.js'

const fallback = document.querySelector('meta[name="description"]')?.content ?? ''

function set(selector, create, attribute, value) {
  let element = document.head.querySelector(selector)
  if (!value) return element?.remove()
  if (!element) {
    element = document.createElement(create[0])
    element.setAttribute(create[1], create[2])
    document.head.append(element)
  }
  element.setAttribute(attribute, value)
}

// Sets the browser tab title and what search engines read. `hidden` keeps a page out of them.
export default function Title({ children, description, hidden = false, canonical }) {
  const { pathname } = useLocation()
  const title = children ? `${children} | ${shop.name}` : shop.name
  const address = hidden ? '' : shop.url + (canonical ?? pathname)
  useEffect(() => {
    document.title = title
    set('meta[name="description"]', ['meta', 'name', 'description'], 'content', description?.replace(/\s+/g, ' ').slice(0, 160) || fallback)
    set('meta[name="robots"]', ['meta', 'name', 'robots'], 'content', hidden ? 'noindex' : '')
    set('link[rel="canonical"]', ['link', 'rel', 'canonical'], 'href', address)
  }, [title, description, hidden, address])
  return null
}
