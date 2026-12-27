import Title from '../components/Title.jsx'
import { useProducts } from '../products.jsx'
import { infoPages } from '../shop.js'
import NotFound from './NotFound.jsx'

export default function Info({ page }) {
  const text = useProducts().settings[page]
  if (!text) return <NotFound />
  return (
    <section className="section text">
      <Title description={text}>{infoPages[page]}</Title>
      <h1>{infoPages[page]}</h1>
      <p className="lines-kept">{text}</p>
    </section>
  )
}
