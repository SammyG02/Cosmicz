import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/instrument-sans'
import './styles.css'
import App from './App.jsx'
import { BagProvider } from './bag.jsx'
import Crash from './components/Crash.jsx'
import { ProductsProvider } from './products.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Crash>
      <BrowserRouter useTransitions={false}>
        <ProductsProvider><BagProvider><App /></BagProvider></ProductsProvider>
      </BrowserRouter>
    </Crash>
  </StrictMode>,
)
