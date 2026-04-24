import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import frFR from 'antd/locale/fr_FR'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <ConfigProvider
      locale={frFR}
      direction="ltr"
      theme={{
        token: {
          colorPrimary: '#1a3c6e',
          colorSuccess: '#2e7d32',
          colorWarning: '#e65100',
          colorError: '#c62828',
          fontFamily: "'Inter', 'Segoe UI', sans-serif",
          borderRadius: 8,
          fontSize: 14,
        },
        components: {
          Layout: { siderBg: '#0f2447', headerBg: '#ffffff' },
        }
      }}
    >
      <App />
    </ConfigProvider>
  </BrowserRouter>
)
