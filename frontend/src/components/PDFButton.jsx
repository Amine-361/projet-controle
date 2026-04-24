import React, { useState } from 'react'
import { Button, Tooltip } from 'antd'
import { FilePdfOutlined } from '@ant-design/icons'

export default function PDFButton({ onClick, label = 'Exporter PDF', size = 'small', type = 'default' }) {
  const [loading, setLoading] = useState(false)

  const handle = async () => {
    setLoading(true)
    try { await onClick() }
    catch(e) { console.error('PDF error:', e) }
    finally { setLoading(false) }
  }

  return (
    <Tooltip title="Télécharger en PDF">
      <Button
        size={size}
        type={type}
        icon={<FilePdfOutlined />}
        loading={loading}
        onClick={handle}
        style={{ color: '#c62828', borderColor: '#c62828', fontWeight: 600 }}
      >
        {label}
      </Button>
    </Tooltip>
  )
}
