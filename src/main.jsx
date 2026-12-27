import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/instrument-sans'
import './styles.css'
import App from './App.jsx'
import { BagProvider } from './bag.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <BagProvider><App /></BagProvider>
    </BrowserRouter>
  </StrictMode>,
)
