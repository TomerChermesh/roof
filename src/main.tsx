import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { installKeyboard } from './lib/keyboard'
import App from './App'
import './index.css'
import { applyTheme } from './lib/theme'

applyTheme()

installKeyboard()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
