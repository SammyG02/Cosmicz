import Title from '../components/Title.jsx'
import { useProducts } from '../products.jsx'
import NotFound from './NotFound.jsx'

const social = { telegram: ['Telegram', 'https://t.me/'], instagram: ['Instagram', 'https://instagram.com/'], tiktok: ['TikTok', 'https://tiktok.com/@'], facebook: ['Facebook', 'https://facebook.com/'] }

// Only details the owner has filled in. Social names are saved without the address or @.
export const contactLinks = (settings) => [
  settings.phone && { name: 'Phone', text: settings.phone, href: `tel:${settings.phone.replace(/[^\d+]/g, '')}` },
  settings.email && { name: 'Email', text: settings.email, href: `mailto:${settings.email}` },
  ...Object.entries(social).map(([key, [name, base]]) => settings[key] && { name, text: `@${settings[key]}`, href: base + encodeURIComponent(settings[key]) }),
].filter(Boolean)

export default function Contact() {
  const { settings } = useProducts()
  const links = contactLinks(settings)
  if (!links.length && !settings.address) return <NotFound />
  return (
    <section className="section text">
      <Title>Contact</Title>
      <h1>Contact</h1>
      <dl className="facts">
        {links.map((l) => <div key={l.name}><dt>{l.name}</dt><dd><a className="text-link" href={l.href}>{l.text}</a></dd></div>)}
        {settings.address && <div><dt>Address</dt><dd className="lines-kept">{settings.address}</dd></div>}
      </dl>
    </section>
  )
}
