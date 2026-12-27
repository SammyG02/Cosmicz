import { Link } from 'react-router'
import Title from '../components/Title.jsx'

export default function NotFound() {
  return <section className="section empty"><Title hidden>Page not found</Title><h1>We can’t find that page</h1><Link className="button" to="/shop">Shop all products</Link></section>
}
