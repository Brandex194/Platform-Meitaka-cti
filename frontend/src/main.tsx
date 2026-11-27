import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import { initKeycloak } from './lib/keycloak'
import './index.css'

initKeycloak().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
