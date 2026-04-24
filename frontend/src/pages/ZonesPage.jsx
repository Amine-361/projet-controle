import React, { useState, useEffect, useCallback } from 'react'
import {
  Table, Button, Modal, Form, Input, Select, Space, Popconfirm,
  message, Tag, Alert, Tooltip, Spin, Steps, Divider, Badge, Empty, Row, Col
} from 'antd'
import {
  PlusOutlined, EditOutlined, DeleteOutlined, EnvironmentOutlined,
  SearchOutlined, ShopOutlined, LoadingOutlined, CheckCircleOutlined,
  CloseOutlined, AimOutlined, InfoCircleOutlined, ReloadOutlined
} from '@ant-design/icons'
import {
  MapContainer, TileLayer, Marker, Popup, Polygon, useMapEvents, useMap
} from 'react-leaflet'
import L from 'leaflet'
import { zoneAPI, commercantAPI } from '../services/api'
import { GUELMA_CENTER } from '../utils/constants'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
})

const ZONE_COLORS = [
  '#3b5bdb', '#e03131', '#2f9e44', '#e67700', '#7048e8',
  '#0c8599', '#c2255c', '#5c7a29', '#1864ab', '#862e9c'
]

// ── Graham Scan Convex Hull ──────────────────────────────────────────────────
function convexHull(pts) {
  if (pts.length < 3) return pts
  const sorted = [...pts].sort((a, b) => a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1])
  const cross = (O, A, B) => (A[0] - O[0]) * (B[1] - O[1]) - (A[1] - O[1]) * (B[0] - O[0])
  const lo = []
  for (const p of sorted) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop()
    lo.push(p)
  }
  const hi = []
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]
    while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop()
    hi.push(p)
  }
  hi.pop(); lo.pop()
  return [...lo, ...hi]
}

// ── Reverse geocode a click to get street name ───────────────────────────────
async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=fr`,
      { headers: { 'User-Agent': 'ZoneManagerApp/1.0' } }
    )
    const j = await r.json()
    return j.address?.road
      || j.address?.pedestrian
      || j.address?.footway
      || j.address?.residential
      || j.display_name?.split(',')[0]
      || `Point (${lat.toFixed(4)}, ${lng.toFixed(4)})`
  } catch { return `Point (${lat.toFixed(4)}, ${lng.toFixed(4)})` }
}

// ── Map click → save coordinate + reverse geocode ────────────────────────────
function MapClickHandler({ active, onPoint }) {
  const [loading, setLoading] = useState(false)
  useMapEvents({
    click: async (e) => {
      if (!active || loading) return
      const { lat, lng } = e.latlng
      setLoading(true)
      const name = await reverseGeocode(lat, lng)
      onPoint({ lat, lng, name })
      setLoading(false)
    }
  })
  return null
}

// ── Fit map to polygon ────────────────────────────────────────────────────────
function FitBounds({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length >= 2) {
      try { map.fitBounds(points, { padding: [40, 40], maxZoom: 16 }) } catch { }
    }
  }, [points.length]) // eslint-disable-line
  return null
}

function FlyTo({ pos }) {
  const map = useMap()
  useEffect(() => { if (pos) map.flyTo(pos, 15, { duration: 1 }) }, [pos])
  return null
}

// ── Activity labels ───────────────────────────────────────────────────────────
const TYPE_LABELS = {
  BOUCHERIE: '🥩 Boucherie', PATISSERIE: '🍰 Pâtisserie',
  FRUITS_LEGUMES: '🥦 Fruits/Légumes', EPICERIE: '🛒 Épicerie',
  PHARMACIE: '💊 Pharmacie', VETEMENTS: '👗 Vêtements',
  PAPETERIE: '📚 Papeterie', RESTAURANT: '🍽️ Restaurant',
  CAFE: '☕ Café', MATERIAUX_CONSTRUCTION: '🧱 Mat. Construction',
  ELECTRONIQUE: '📱 Électronique', AUTRE: '🏪 Autre'
}

// Custom pin icon
const pinIcon = (color, label) => L.divIcon({
  className: '',
  html: `<div style="background:${color};color:#fff;border-radius:50%;width:26px;height:26px;
    display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;
    border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35)">${label}</div>`,
  iconSize: [26, 26], iconAnchor: [13, 13]
})

// ═══════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════
export default function ZonesPage() {
  const [zones, setZones] = useState([])
  const [loading, setLoading] = useState(true)

  // Modal
  const [modal, setModal] = useState({ open: false, record: null })
  const [form] = Form.useForm()
  const [step, setStep] = useState(0)

  // Points: [{lat, lng, name}]
  // Each point is a clicked location with its street name
  const [points, setPoints] = useState([])
  const [picking, setPicking] = useState(false)
  const [geocoding, setGeocoding] = useState(false)

  // Search → geocode a street name → get its coordinates
  const [searchVal, setSearchVal] = useState('')

  // Derived polygon = convex hull of all points
  const polygon = points.length >= 3 ? convexHull(points.map(p => [p.lat, p.lng])) : points.map(p => [p.lat, p.lng])

  // Main map
  const [flyTo, setFlyTo] = useState(null)
  const [selectedZone, setSelectedZone] = useState(null)
  const [commercants, setCommerants] = useState([])
  const [loadingC, setLoadingC] = useState(false)

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    try { const r = await zoneAPI.getAll(); setZones(r.data.data || []) }
    catch { message.error('Erreur chargement zones') }
    setLoading(false)
  }

  // ── Add a clicked point ──────────────────────────────────────────────
  const addPoint = useCallback(({ lat, lng, name }) => {
    setPoints(prev => [...prev, { lat, lng, name }])
  }, [])

  const removePoint = (idx) => setPoints(prev => prev.filter((_, i) => i !== idx))
  const clearPoints = () => setPoints([])

  // ── Search: geocode street name to coordinates ───────────────────────
  const searchAndAddStreet = async () => {
    const q = searchVal.trim()
    if (!q) return
    setGeocoding(true)
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + ', Guelma, Algeria')}&format=json&limit=5`
      const r = await fetch(url)
      const json = await r.json()
      if (json.length === 0) {
        message.warning('Rue non trouvée — cliquez sur la carte à la place')
        setGeocoding(false)
        return
      }
      // Add all found points
      let added = 0
      for (const item of json.slice(0, 3)) {
        const lat = parseFloat(item.lat), lng = parseFloat(item.lon)
        setPoints(prev => [...prev, { lat, lng, name: q }])
        added++
      }
      message.success(`${added} point(s) ajouté(s) pour "${q}"`)
      setSearchVal('')
    } catch { message.error('Erreur de recherche') }
    setGeocoding(false)
  }

  // ── Modal helpers ────────────────────────────────────────────────────
  const openCreate = () => {
    form.resetFields()
    setPoints([]); setStep(0); setPicking(false); setSearchVal('')
    setModal({ open: true, record: null })
  }

  const openEdit = (rec) => {
    form.setFieldsValue({
      nom: rec.nom, quartier: rec.quartier,
      description: rec.description, densiteCommerciale: rec.densiteCommerciale
    })
    // Restore points from saved polygon corners + rues
    const savedPts = (rec.polygon || []).map((p, i) => ({
      lat: p[0], lng: p[1],
      name: rec.rues?.[i % (rec.rues?.length || 1)] || `Point ${i + 1}`
    }))
    setPoints(savedPts)
    setStep(0); setPicking(false); setSearchVal('')
    setModal({ open: true, record: rec })
  }

  // ── Save ─────────────────────────────────────────────────────────────
  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      const poly = polygon.length >= 3 ? polygon : null
      let lat = null, lng = null
      if (poly) {
        lat = poly.reduce((s, p) => s + p[0], 0) / poly.length
        lng = poly.reduce((s, p) => s + p[1], 0) / poly.length
      }
      const uniqueNames = [...new Set(points.map(p => p.name).filter(Boolean))]
      const data = {
        ...vals,
        rues: uniqueNames.length ? uniqueNames : null,
        polygon: poly,
        latitude: lat, longitude: lng
      }
      if (modal.record) {
        await zoneAPI.update(modal.record.id, data); message.success('Zone modifiée ✓')
      } else {
        await zoneAPI.create(data); message.success('Zone créée ✓')
      }
      setModal({ open: false, record: null })
      loadAll()
    } catch (e) {
      if (e.errorFields) { setStep(0); return }
      message.error(e.response?.data?.message || 'Erreur')
    }
  }

  // ── Select zone → load merchants ─────────────────────────────────────
  const selectZone = async (zone) => {
    setSelectedZone(zone)
    if (zone.latitude) setFlyTo([zone.latitude, zone.longitude])
    setLoadingC(true)
    try {
      const r = await commercantAPI.getAll({ zoneId: zone.id })
      setCommerants(r.data.data || [])
    } catch { setCommerants([]) }
    setLoadingC(false)
  }

  const closePanel = () => { setSelectedZone(null); setCommerants([]) }

  // ── Table columns ─────────────────────────────────────────────────────
  const DENSITE = {
    1: { label: 'Faible', color: '#2f9e44' },
    2: { label: 'Moyenne', color: '#e67700' },
    3: { label: 'Forte', color: '#e03131' }
  }

  const columns = [
    {
      title: 'Zone', dataIndex: 'nom',
      render: (v, r, i) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 14, height: 14, borderRadius: 3,
            background: ZONE_COLORS[i % ZONE_COLORS.length], flexShrink: 0
          }} />
          <span
            style={{ fontWeight: 700, color: '#1a3c6e', cursor: 'pointer' }}
            onClick={() => selectZone(r)}>{v}
          </span>
        </div>
      )
    },
    { title: 'Quartier', dataIndex: 'quartier' },
    {
      title: 'Rues', key: 'rues',
      render: r => r.rues?.length
        ? (
          <Tooltip title={r.rues.join(' • ')}>
            <Tag color="blue" style={{ fontSize: 11 }}>{r.rues.length} rue(s)</Tag>
          </Tooltip>
        )
        : <Tag color="default">—</Tag>
    },
    {
      title: 'Périmètre', key: 'poly',
      render: r => r.polygon?.length >= 3
        ? <Tag color="green" style={{ fontSize: 11 }}>✓ polygone</Tag>
        : <Tag color="orange" style={{ fontSize: 11 }}>non défini</Tag>
    },
    {
      title: 'Densité', dataIndex: 'densiteCommerciale',
      render: v => {
        const d = DENSITE[Math.round(v)] || DENSITE[1]
        return <Tag style={{ background: d.color + '20', color: d.color, borderColor: d.color + '60', fontWeight: 600 }}>{d.label}</Tag>
      }
    },
    {
      title: 'Commerçants', key: 'c', align: 'center',
      render: (_, r) => (
        <Badge
          count={r._count?.commercants || 0} showZero
          style={{ backgroundColor: r._count?.commercants > 0 ? '#3b5bdb' : '#9ca3af', cursor: 'pointer' }}
          onClick={() => selectZone(r)}
        />
      )
    },
    {
      title: 'Actions', key: 'actions', width: 130,
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title="Voir sur carte">
            <Button size="small" icon={<EnvironmentOutlined />} onClick={() => selectZone(r)} />
          </Tooltip>
          <Button size="small" icon={<EditOutlined />} type="primary" ghost onClick={() => openEdit(r)} />
          <Popconfirm
            title="Supprimer cette zone ?"
            onConfirm={() =>
              zoneAPI.delete(r.id)
                .then(() => { message.success('Supprimée'); if (selectedZone?.id === r.id) closePanel(); loadAll() })
                .catch(e => message.error(e.response?.data?.message || 'Erreur'))
            }
            okText="Supprimer" cancelText="Annuler" okButtonProps={{ danger: true }}>
            <Button size="small" icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      )
    }
  ]

  const commercantColumns = [
    { title: 'Commerce', dataIndex: 'nomCommercial', render: v => <b style={{ color: '#1a3c6e' }}>{v}</b> },
    { title: 'Gérant', dataIndex: 'nomGerant' },
    { title: 'Activité', dataIndex: 'typeActivite', render: v => <Tag style={{ fontSize: 11 }}>{TYPE_LABELS[v] || v}</Tag> },
    { title: 'Contrôles', key: 'ctrl', render: r => <Tag color="blue">{r._count?.fichesActivite || 0}</Tag> },
    {
      title: 'Violations', key: 'viol',
      render: r => { const n = r._count?.violations || 0; return <Tag color={n > 0 ? 'red' : 'default'}>{n}</Tag> }
    }
  ]

  const zoneIdx = selectedZone ? zones.findIndex(z => z.id === selectedZone.id) : -1
  const selColor = zoneIdx >= 0 ? ZONE_COLORS[zoneIdx % ZONE_COLORS.length] : '#3b5bdb'

  // Map center for modal
  const modalCenter = points.length > 0
    ? [points[points.length - 1].lat, points[points.length - 1].lng]
    : GUELMA_CENTER

  // ═══════════════════════════════════════════════════════════════════════
  return (
    <div>
      {/* ── Header ── */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <EnvironmentOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>Zones de contrôle</h1>
          <Tag color="blue">{zones.length} zone(s)</Tag>
        </div>
        <Button
          type="primary" icon={<PlusOutlined />} onClick={openCreate}
          style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
          Nouvelle zone
        </Button>
      </div>

      {/* ══════════════════════════════════════════════
          Carte principale — polygons seulement, pas de cercles
      ══════════════════════════════════════════════ */}
      <div className="stat-card" style={{ padding: 0, overflow: 'hidden', marginBottom: 16 }}>
        <div style={{ height: 430, borderRadius: 12, overflow: 'hidden' }}>
          <MapContainer center={GUELMA_CENTER} zoom={13} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="© OpenStreetMap"
            />
            {flyTo && <FlyTo pos={flyTo} />}

            {zones.map((z, i) => {
              const color = ZONE_COLORS[i % ZONE_COLORS.length]
              const isSel = selectedZone?.id === z.id
              return (
                <React.Fragment key={z.id}>
                  {/* Polygon only — no circles */}
                  {z.polygon?.length >= 3 && (
                    <Polygon
                      positions={z.polygon}
                      pathOptions={{
                        color,
                        fillColor: color,
                        fillOpacity: isSel ? 0.42 : 0.16,
                        weight: isSel ? 4 : 2.5
                      }}
                      eventHandlers={{ click: () => selectZone(z) }}>
                      <Popup>
                        <div style={{ minWidth: 150 }}>
                          <b style={{ color, fontSize: 13 }}>{z.nom}</b><br />
                          <span style={{ fontSize: 11 }}>{z.quartier}</span><br />
                          <span style={{ fontSize: 11, fontWeight: 600 }}>{z._count?.commercants || 0} commerçant(s)</span>
                          {z.rues?.length > 0 && (
                            <><br /><span style={{ fontSize: 10, color: '#6b7280' }}>🛣️ {z.rues.slice(0, 3).join(', ')}{z.rues.length > 3 ? '...' : ''}</span></>
                          )}
                        </div>
                      </Popup>
                    </Polygon>
                  )}
                  {/* Center label marker (only if polygon exists) */}
                  {z.latitude && z.polygon?.length >= 3 && (
                    <Marker
                      position={[z.latitude, z.longitude]}
                      icon={pinIcon(color, (i + 1).toString())}
                      eventHandlers={{ click: () => selectZone(z) }}>
                      <Popup>
                        <b style={{ color }}>{z.nom}</b><br />
                        <span style={{ fontSize: 11 }}>{z._count?.commercants || 0} commerçant(s)</span>
                      </Popup>
                    </Marker>
                  )}
                </React.Fragment>
              )
            })}
          </MapContainer>
        </div>

        {/* Légende */}
        {zones.length > 0 && (
          <div style={{ padding: '8px 14px', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', borderTop: '1px solid #f3f4f6' }}>
            <span style={{ fontSize: 11, color: '#9ca3af' }}>Zones :</span>
            {zones.map((z, i) => (
              <div
                key={z.id}
                onClick={() => selectZone(z)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '3px 10px', borderRadius: 20, cursor: 'pointer',
                  background: selectedZone?.id === z.id ? ZONE_COLORS[i % ZONE_COLORS.length] : ZONE_COLORS[i % ZONE_COLORS.length] + '18',
                  border: `1.5px solid ${ZONE_COLORS[i % ZONE_COLORS.length]}55`,
                  transition: 'all 0.15s'
                }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: ZONE_COLORS[i % ZONE_COLORS.length] }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: selectedZone?.id === z.id ? '#fff' : ZONE_COLORS[i % ZONE_COLORS.length] }}>
                  {z.nom}
                </span>
                <span style={{ fontSize: 10, color: selectedZone?.id === z.id ? 'rgba(255,255,255,0.75)' : '#9ca3af' }}>
                  ({z._count?.commercants || 0})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════
          Panel commerçants de la zone sélectionnée
      ══════════════════════════════════════════════ */}
      {selectedZone && (
        <div className="stat-card" style={{ marginBottom: 16, borderLeft: `5px solid ${selColor}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 16, height: 16, borderRadius: 4, background: selColor }} />
                <span style={{ fontWeight: 800, fontSize: 16, color: '#1a3c6e' }}>{selectedZone.nom}</span>
                <Tag color="blue">{commercants.length} commerçant(s)</Tag>
              </div>
              <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                Quartier : {selectedZone.quartier}
                {selectedZone.description && ` — ${selectedZone.description}`}
              </div>
              {selectedZone.rues?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                  {selectedZone.rues.map((r, i) => (
                    <Tag key={i} style={{ fontSize: 10, margin: 0 }}>🛣️ {r}</Tag>
                  ))}
                </div>
              )}
            </div>
            <Button size="small" icon={<CloseOutlined />} onClick={closePanel} />
          </div>

          <Divider style={{ margin: '10px 0 12px' }} />

          <div style={{ fontWeight: 700, fontSize: 13, color: '#374151', marginBottom: 10 }}>
            <ShopOutlined style={{ marginRight: 6 }} />Commerçants dans cette zone
          </div>

          {loadingC ? (
            <div style={{ textAlign: 'center', padding: 28 }}>
              <Spin indicator={<LoadingOutlined style={{ fontSize: 28, color: '#1a3c6e' }} />} />
            </div>
          ) : commercants.length === 0 ? (
            <Empty description="Aucun commerçant enregistré dans cette zone" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <Table
              dataSource={commercants} columns={commercantColumns}
              rowKey="id" size="small"
              pagination={{ pageSize: 8, simple: true }}
            />
          )}
        </div>
      )}

      {/* ── Table des zones ── */}
      <div className="stat-card">
        <Table
          dataSource={zones} columns={columns} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucune zone — cliquez sur "Nouvelle zone" pour commencer' }}
          pagination={{ pageSize: 10 }}
        />
      </div>

      {/* ══════════════════════════════════════════════════════════
          Modal Créer / Modifier
      ══════════════════════════════════════════════════════════ */}
      <Modal
        open={modal.open}
        title={
          <span style={{ fontWeight: 700, color: '#1a3c6e', fontSize: 15 }}>
            {modal.record ? '✏️ Modifier la zone' : '➕ Nouvelle zone de contrôle'}
          </span>
        }
        onOk={handleSave}
        onCancel={() => { setModal({ open: false, record: null }); setPicking(false) }}
        okText={modal.record ? 'Enregistrer' : 'Créer la zone'}
        cancelText="Annuler"
        width={1020}
        okButtonProps={{
          disabled: step === 1 && points.length < 3,
          style: { background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none' }
        }}
        styles={{ body: { paddingTop: 6 } }}
      >
        {/* Wizard steps */}
        <Steps
          current={step}
          size="small"
          style={{ marginBottom: 18 }}
          items={[
            { title: 'Informations', icon: <InfoCircleOutlined /> },
            { title: 'Rues & Périmètre', icon: <AimOutlined /> }
          ]}
          onChange={async (s) => {
            if (s === 1) { try { await form.validateFields(); setStep(1) } catch { } }
            else setStep(s)
          }}
        />

        {/* ── STEP 0 : Infos ── */}
        {step === 0 && (
          <div style={{ maxWidth: 580, margin: '0 auto' }}>
            <Form form={form} layout="vertical">
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="nom" label="Nom de la zone" rules={[{ required: true, message: 'Requis' }]}>
                    <Input
                      prefix={<EnvironmentOutlined style={{ color: '#1a3c6e' }} />}
                      placeholder="Ex: Zone Centre-Ville"
                      size="large"
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="quartier" label="Quartier / Secteur" rules={[{ required: true, message: 'Requis' }]}>
                    <Input placeholder="Ex: Centre, Ben Badis..." size="large" />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="description" label="Description">
                <Input.TextArea rows={2} placeholder="Décrivez cette zone..." />
              </Form.Item>
              <Form.Item name="densiteCommerciale" label="Densité commerciale" initialValue={1}>
                <Select size="large" options={[
                  { value: 1, label: '🟢 Faible — peu de commerces' },
                  { value: 2, label: '🟡 Moyenne' },
                  { value: 3, label: '🔴 Forte — zone très commerciale' },
                ]} />
              </Form.Item>
            </Form>
            <div style={{ textAlign: 'right', marginTop: 8 }}>
              <Button
                type="primary" size="large"
                style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none' }}
                onClick={async () => { try { await form.validateFields(); setStep(1) } catch { } }}>
                Suivant → Définir le périmètre
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 1 : Streets + Map ── */}
        {step === 1 && (
          <Row gutter={14}>
            {/* Left: point list */}
            <Col xs={24} lg={8}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#1a3c6e', marginBottom: 10 }}>
                📍 Points sur la carte ({points.length})
              </div>

              {/* Search bar */}
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                <Input
                  value={searchVal}
                  onChange={e => setSearchVal(e.target.value)}
                  onPressEnter={searchAndAddStreet}
                  prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
                  placeholder="Nom de rue à rechercher..."
                  size="small"
                  allowClear
                />
                <Button
                  size="small" type="primary" loading={geocoding}
                  style={{ background: '#1a3c6e', border: 'none', minWidth: 54 }}
                  onClick={searchAndAddStreet}>
                  Aller
                </Button>
              </div>

              {/* Pick mode toggle */}
              <Button
                block size="small"
                type={picking ? 'primary' : 'dashed'}
                icon={<AimOutlined />}
                style={picking
                  ? { background: '#2f9e44', border: 'none', marginBottom: 8, fontWeight: 700 }
                  : { marginBottom: 8 }}
                onClick={() => setPicking(p => !p)}>
                {picking ? '✋ Arrêter (clic sur carte actif)' : '🗺️ Cliquer sur la carte pour ajouter'}
              </Button>

              {picking && (
                <Alert
                  type="success" showIcon style={{ marginBottom: 8, fontSize: 11 }}
                  message="Cliquez sur n'importe quel endroit de la zone — le nom de la rue sera détecté automatiquement."
                />
              )}

              {/* Points list */}
              {points.length === 0 ? (
                <div style={{
                  textAlign: 'center', padding: '22px 10px',
                  border: '1.5px dashed #d1d5db', borderRadius: 8,
                  color: '#9ca3af', fontSize: 12
                }}>
                  <AimOutlined style={{ fontSize: 22, display: 'block', marginBottom: 6 }} />
                  Aucun point — cliquez sur la carte pour<br />délimiter les bords de la zone
                </div>
              ) : (
                <>
                  <div style={{
                    border: '1px solid #e5e7eb', borderRadius: 8,
                    maxHeight: 220, overflowY: 'auto', background: '#fafafa'
                  }}>
                    {points.map((pt, i) => (
                      <div key={i} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '5px 10px',
                        borderBottom: i < points.length - 1 ? '1px solid #f3f4f6' : 'none'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <div style={{
                            width: 20, height: 20, borderRadius: '50%',
                            background: '#1a3c6e', color: '#fff',
                            fontSize: 10, fontWeight: 700,
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>{i + 1}</div>
                          <span style={{ fontSize: 11 }}>{pt.name}</span>
                        </div>
                        <Button type="text" danger size="small" icon={<CloseOutlined />}
                          style={{ padding: '0 4px' }} onClick={() => removePoint(i)} />
                      </div>
                    ))}
                  </div>
                  <Button
                    size="small" danger block style={{ marginTop: 6 }}
                    icon={<DeleteOutlined />} onClick={clearPoints}>
                    Effacer tous les points
                  </Button>
                </>
              )}

              {/* Status */}
              <div style={{
                marginTop: 10, padding: '8px 12px', borderRadius: 8,
                background: polygon.length >= 3 ? '#f0fdf4' : '#fffbeb',
                border: `1px solid ${polygon.length >= 3 ? '#86efac' : '#fde68a'}`
              }}>
                {polygon.length >= 3 ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#16a34a' }}>
                    <CheckCircleOutlined />
                    Périmètre prêt — {polygon.length} points, {[...new Set(points.map(p => p.name))].length} rue(s)
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: '#92400e' }}>
                    ⚠️ Ajoutez au moins <b>3 points</b> sur la carte pour créer le périmètre
                    ({points.length}/3)
                  </div>
                )}
              </div>
            </Col>

            {/* Right: Map */}
            <Col xs={24} lg={16}>
              <div style={{ marginBottom: 6, fontSize: 12, fontWeight: 600, color: '#374151' }}>
                {picking
                  ? <span style={{ color: '#2f9e44' }}>🟢 Mode actif — cliquez sur les bords de votre zone</span>
                  : '📍 Carte — cliquez sur "Cliquer sur la carte" puis délimitez votre zone'
                }
              </div>

              <div style={{
                height: 400, borderRadius: 10, overflow: 'hidden', position: 'relative',
                border: picking ? '2.5px solid #2f9e44' : '1.5px solid #d1d5db',
                cursor: picking ? 'crosshair' : 'grab'
              }}>
                <MapContainer
                  center={modalCenter}
                  zoom={14}
                  style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />

                  <MapClickHandler active={picking} onPoint={(pt) => { addPoint(pt); setPicking(false) }} />

                  {/* Fit map to points */}
                  {points.length >= 2 && <FitBounds points={points.map(p => [p.lat, p.lng])} />}

                  {/* Other zones in background */}
                  {zones.filter(z => z.id !== modal.record?.id).map((z, i) => (
                    z.polygon?.length >= 3 && (
                      <Polygon key={z.id} positions={z.polygon}
                        pathOptions={{
                          color: ZONE_COLORS[i % ZONE_COLORS.length],
                          fillOpacity: 0.07, weight: 1.5, dashArray: '6,5'
                        }} />
                    )
                  ))}

                  {/* THE POLYGON — convex hull of all points */}
                  {polygon.length >= 3 && (
                    <Polygon
                      positions={polygon}
                      pathOptions={{
                        color: '#1a3c6e',
                        fillColor: '#3b5bdb',
                        fillOpacity: 0.25,
                        weight: 3
                      }}>
                      <Popup>
                        <b>Périmètre de la zone</b><br />
                        <span style={{ fontSize: 11 }}>{points.length} point(s) cliqué(s)</span>
                      </Popup>
                    </Polygon>
                  )}

                  {/* Points markers */}
                  {points.map((pt, i) => (
                    <Marker
                      key={i}
                      position={[pt.lat, pt.lng]}
                      icon={pinIcon('#1a3c6e', (i + 1).toString())}>
                      <Popup>
                        <b>Point {i + 1}</b><br />
                        <span style={{ fontSize: 11 }}>{pt.name}</span><br />
                        <Button
                          size="small" danger style={{ marginTop: 4 }}
                          onClick={() => removePoint(i)}>Supprimer</Button>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>
              <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>
                Cliquez sur les <b>bords</b> de votre zone pour les délimiter. Le polygone se dessine automatiquement dès 3 points.
              </div>
            </Col>
          </Row>
        )}
      </Modal>
    </div>
  )
}