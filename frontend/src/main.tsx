import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/theme.css'
import App from './App.tsx'

// The sample screens exist only under `npm run dev`. Builds leave them out.
const Root =
  import.meta.env.DEV && /^\/samples\/?$/.test(window.location.pathname)
    ? (await import('./samples/Samples')).default
    : App

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
