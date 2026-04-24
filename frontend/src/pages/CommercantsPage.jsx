import React, { useState, useEffect, useCallback } from 'react'
import { Table, Button, Modal, Form, Input, Select, Space, Popconfirm, message, Tag, Row, Col, Tabs, Drawer, Alert, Progress, Steps, Spin } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, ShopOutlined, AimOutlined, CompassOutlined, EyeOutlined, ClockCircleOutlined, ArrowRightOutlined } from '@ant-design/icons'
import { MapContainer, TileLayer, Marker, Popup, Polygon, Polyline, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { commercantAPI, zoneAPI } from '../services/api'
import { generateCommercantsListePDF } from '../utils/pdfGenerator'
import PDFButton from '../components/PDFButton'
import { TYPE_ACTIVITE, GUELMA_CENTER } from '../utils/constants'
import useAuthStore from '../store/authStore'
import dayjs from 'dayjs'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
})

const ACTIVITY_COLORS = {
  BOUCHERIE: '#c62828', PATISSERIE: '#e65100', FRUITS_LEGUMES: '#2e7d32',
  EPICERIE: '#1a3c6e', PHARMACIE: '#6a1b9a', VETEMENTS: '#00838f',
  PAPETERIE: '#f57f17', RESTAURANT: '#e91e63', CAFE: '#5d4037',
  MATERIAUX_CONSTRUCTION: '#455a64', ELECTRONIQUE: '#1565c0', AUTRE: '#757575'
}
const ZONE_COLORS = ['#1a3c6e', '#e65100', '#2e7d32', '#c62828', '#6a1b9a', '#00838f', '#f57f17', '#e91e63']

const makeIcon = (color, size = 28) => L.divIcon({
  className: '',
  html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);transform:rotate(-45deg)"></div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size], popupAnchor: [0, -size]
})

const userIcon = L.divIcon({
  className: '',
  html: `<div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#2e75b6,#1a3c6e);border:3px solid #fff;box-shadow:0 0 0 5px rgba(46,117,182,0.25);display:flex;align-items:center;justify-content:center;font-size:16px">📍</div>`,
  iconSize: [36, 36], iconAnchor: [18, 18]
})

function MapClickHandler({ active, onAdd }) {
  useMapEvents({ click: e => { if (active) onAdd([e.latlng.lat, e.latlng.lng]) } })
  return null
}
function FlyTo({ pos, zoom = 17 }) {
  const map = useMap()
  useEffect(() => { if (pos) map.flyTo(pos, zoom, { duration: 1.5 }) }, [pos])
  return null
}

// ── Calcul distance ──
function dist(lat1, lon1, lat2, lon2) {
  const R = 6371000, dl = (lat2 - lat1) * Math.PI / 180, dg = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dl / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dg / 2) ** 2
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

// ── Obtenir itinéraire OSRM ──
async function getRoute(fromLat, fromLng, toLat, toLng) {
  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true&annotations=false`
    const res = await fetch(url)
    const data = await res.json()
    if (data.code !== 'Ok' || !data.routes?.[0]) return null
    const route = data.routes[0]
    return {
      coords: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distance: route.distance,
      duration: route.duration,
      steps: route.legs[0].steps.map(s => ({
        instruction: s.maneuver.instruction || translateManeuver(s.maneuver),
        name: s.name,
        distance: s.distance,
        duration: s.duration,
        type: s.maneuver.type,
        modifier: s.maneuver.modifier
      }))
    }
  } catch (e) { return null }
}

// ── Traduire manœuvres en français ──
function translateManeuver(maneuver) {
  const t = maneuver.type
  const m = maneuver.modifier || ''
  const map = {
    'depart': '🚶 Départ',
    'arrive': '🎯 Vous êtes arrivé',
    'turn': m === 'left' ? '⬅️ Tournez à gauche' : m === 'right' ? '➡️ Tournez à droite' : m === 'slight left' ? '↖️ Légèrement à gauche' : m === 'slight right' ? '↗️ Légèrement à droite' : m === 'sharp left' ? '⬅️ Virage serré à gauche' : m === 'sharp right' ? '➡️ Virage serré à droite' : '⬆️ Continuez tout droit',
    'new name': '⬆️ Continuez sur',
    'continue': '⬆️ Continuez sur',
    'merge': '↗️ Rejoignez la voie',
    'on ramp': '↗️ Prenez la bretelle',
    'off ramp': '↘️ Quittez la bretelle',
    'fork': m === 'left' ? '↖️ Prenez à gauche au carrefour' : '↗️ Prenez à droite au carrefour',
    'roundabout': '🔄 Prenez le rond-point',
    'rotary': '🔄 Prenez le rond-point',
    'end of road': m === 'left' ? '⬅️ En fin de route, tournez à gauche' : '➡️ En fin de route, tournez à droite',
    'use lane': '➡️ Restez sur la voie',
  }
  return map[t] || `⬆️ ${t}`
}

function formatDuration(sec) {
  const m = Math.round(sec / 60)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)}h ${m % 60}min`
}

function formatDist(m) {
  if (m < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(1)} km`
}

export default function CommercantsPage() {
  const [commercants, setCommercants] = useState([])
  const [zones, setZones] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterZone, setFilterZone] = useState(null)
  const [filterType, setFilterType] = useState(null)
  const [modal, setModal] = useState({ open: false, record: null })
  const [detailDrawer, setDetailDrawer] = useState(null)
  const [detailData, setDetailData] = useState(null)
  const [form] = Form.useForm()
  const [activeTab, setActiveTab] = useState('map')
  const [clickMode, setClickMode] = useState(false)
  const [pendingCoords, setPendingCoords] = useState(null)
  const [userPos, setUserPos] = useState(null)
  const [routeData, setRouteData] = useState(null)
  const [routeTarget, setRouteTarget] = useState(null)
  const [loadingRoute, setLoadingRoute] = useState(false)
  const [navDrawer, setNavDrawer] = useState(false)
  const [mapSearch, setMapSearch] = useState('')
  const [flyTo, setFlyTo] = useState(null)
  const [detectedZone, setDetectedZone] = useState(null)
  const { user } = useAuthStore()

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [cRes, zRes] = await Promise.all([
        commercantAPI.getAll({ search, zoneId: filterZone, typeActivite: filterType }),
        zoneAPI.getAll()
      ])
      setCommercants(cRes.data.data || [])
      setZones(zRes.data.data || [])
    } catch (e) { message.error('Erreur') }
    setLoading(false)
  }, [search, filterZone, filterType])

  useEffect(() => { loadAll() }, [loadAll])

  // ── Détecter zone depuis coordonnées ──
  const detectZone = useCallback(async (lat, lng) => {
    try {
      const res = await zoneAPI.detect(lat, lng)
      if (res.data.data) {
        setDetectedZone(res.data.data)
        form.setFieldValue('zoneId', res.data.data.id)
        message.info(`Zone détectée : ${res.data.data.nom}`)
      }
    } catch (e) { }
  }, [form])

  // ── Clic sur la carte pour placer commerçant ──
  const handleMapClick = async (coords) => {
    if (!clickMode) return
    setPendingCoords(coords)
    form.setFieldsValue({ latitude: coords[0].toFixed(6), longitude: coords[1].toFixed(6) })
    await detectZone(coords[0], coords[1])
    setClickMode(false)
    setModal(m => ({ ...m, open: true }))
    message.success('Position enregistrée — complétez les informations du commerçant')
  }

  // ── Localisation agent ──
  const getUserLocation = () => {
    if (!navigator.geolocation) return message.error('Géolocalisation non supportée')
    navigator.geolocation.getCurrentPosition(
      pos => { setUserPos([pos.coords.latitude, pos.coords.longitude]); message.success('Position détectée !') },
      () => message.error('Impossible de détecter votre position')
    )
  }

  // ── Navigation OSRM ──
  const navigateTo = async (c) => {
    if (!c.latitude || !c.longitude) return message.warning('Ce commerçant n\'a pas de coordonnées GPS')
    if (!userPos) {
      await new Promise(resolve => {
        navigator.geolocation.getCurrentPosition(pos => {
          setUserPos([pos.coords.latitude, pos.coords.longitude])
          resolve()
        }, () => { message.error('Activez votre géolocalisation'); resolve() })
      })
    }
    const pos = userPos || GUELMA_CENTER
    setLoadingRoute(true)
    setRouteTarget(c)
    setActiveTab('map')
    const route = await getRoute(pos[0], pos[1], c.latitude, c.longitude)
    if (route) {
      setRouteData(route)
      setFlyTo([c.latitude, c.longitude])
      setNavDrawer(true)
    } else {
      // Fallback ligne droite
      setRouteData({ coords: [pos, [c.latitude, c.longitude]], distance: dist(pos[0], pos[1], c.latitude, c.longitude), duration: null, steps: [] })
      message.warning('Itinéraire détaillé non disponible — ligne directe affichée')
    }
    setLoadingRoute(false)
  }

  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      const data = { ...vals, latitude: vals.latitude ? parseFloat(vals.latitude) : null, longitude: vals.longitude ? parseFloat(vals.longitude) : null }
      if (modal.record) { await commercantAPI.update(modal.record.id, data); message.success('Commerçant modifié') }
      else { await commercantAPI.create(data); message.success('Commerçant ajouté !') }
      setModal({ open: false, record: null }); setPendingCoords(null); setDetectedZone(null); loadAll()
    } catch (e) { if (e.errorFields) return; message.error(e.response?.data?.message || 'Erreur') }
  }

  const openDetail = async (c) => {
    setDetailDrawer(c); setDetailData(null)
    try { const res = await commercantAPI.getOne(c.id); setDetailData(res.data.data) } catch (e) { }
  }

  const mapFiltered = commercants.filter(c => {
    if (!mapSearch) return true
    const q = mapSearch.toLowerCase()
    return c.nomCommercial?.toLowerCase().includes(q) || c.nomGerant?.toLowerCase().includes(q) || c.numRegistreCommerce?.toLowerCase().includes(q) || c.adresse?.toLowerCase().includes(q)
  }).filter(c => !filterType || c.typeActivite === filterType)

  const columns = [
    {
      title: 'Commerçant', key: 'nom', render: r => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: ACTIVITY_COLORS[r.typeActivite] || '#999', flexShrink: 0 }} />
          <div>
            <div style={{ fontWeight: 700, color: '#1a3c6e', cursor: 'pointer' }} onClick={() => openDetail(r)}>{r.nomCommercial}</div>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>{r.nomGerant}</div>
          </div>
        </div>
      )
    },
    { title: 'Activité', dataIndex: 'typeActivite', render: v => <Tag style={{ background: ACTIVITY_COLORS[v] + '22', color: ACTIVITY_COLORS[v], border: `1px solid ${ACTIVITY_COLORS[v]}44` }}>{TYPE_ACTIVITE[v] || v}</Tag> },
    { title: 'Zone', key: 'zone', render: r => <Tag color="geekblue">{r.zone?.nom || '—'}</Tag> },
    { title: 'N° RC', dataIndex: 'numRegistreCommerce', render: v => v ? <code style={{ background: '#f1f5f9', padding: '2px 5px', borderRadius: 3, fontSize: 10 }}>{v}</code> : '—' },
    { title: 'GPS', key: 'gps', render: r => r.latitude ? <Tag color="green">📍</Tag> : <Tag>—</Tag> },
    { title: 'Contrôles', key: 'c', render: r => <b style={{ color: '#1a3c6e' }}>{r._count?.fichesActivite || 0}</b> },
    { title: 'Violations', key: 'v', render: r => r._count?.violations > 0 ? <Tag color="red">⚠ {r._count.violations}</Tag> : <Tag color="green">0</Tag> },
    {
      title: 'Actions', key: 'actions', render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => openDetail(r)} />
          <Button size="small" icon={<CompassOutlined />} style={{ color: '#2e75b6', borderColor: '#2e75b6' }} loading={loadingRoute && routeTarget?.id === r.id} onClick={() => navigateTo(r)} />
          <Button size="small" icon={<EditOutlined />} type="primary" ghost onClick={() => { form.setFieldsValue({ ...r, zoneId: r.zoneId }); setModal({ open: true, record: r }) }} />
          <Popconfirm title="Supprimer ?" onConfirm={() => commercantAPI.delete(r.id).then(() => { message.success('Supprimé'); loadAll() }).catch(e => message.error(e.response?.data?.message || 'Erreur'))} okText="Supprimer" cancelText="Annuler" okButtonProps={{ danger: true }}>
            <Button size="small" icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <ShopOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>Gestion des Commerçants</h1>
          <Tag color="blue">{commercants.length}</Tag>
        </div>
        <Space>
          <PDFButton label="PDF" onClick={() => generateCommercantsListePDF(commercants)} />
          <Button type="primary" icon={<PlusOutlined />}
            onClick={() => { form.resetFields(); setDetectedZone(null); setPendingCoords(null); setModal({ open: true, record: null }) }}
            style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
            {['AGENT', 'CHEF_BRIGADE'].includes(user?.role) ? '+ Terrain' : 'Nouveau commerçant'}
          </Button>
        </Space>
      </div>

      {/* Filtres */}
      <div className="stat-card" style={{ marginBottom: 16, padding: '12px 20px' }}>
        <Row gutter={[12, 8]} align="middle">
          <Col xs={24} sm={8}>
            <Input.Search placeholder="Nom, RC, gérant, adresse..." value={search} onChange={e => setSearch(e.target.value)} onSearch={setSearch} allowClear />
          </Col>
          <Col xs={12} sm={5}>
            <Select allowClear placeholder="Zone" style={{ width: '100%' }} onChange={setFilterZone}
              options={zones.map(z => ({ value: z.id, label: z.nom }))} />
          </Col>
          <Col xs={12} sm={5}>
            <Select allowClear placeholder="Activité" style={{ width: '100%' }} onChange={setFilterType}
              options={Object.entries(TYPE_ACTIVITE).map(([k, v]) => ({ value: k, label: v }))} />
          </Col>
          <Col xs={24} sm={6}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {Object.entries(TYPE_ACTIVITE).map(([k, v]) => {
                const cnt = commercants.filter(c => c.typeActivite === k).length
                if (!cnt) return null
                return <div key={k} onClick={() => setFilterType(filterType === k ? null : k)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 3, padding: '2px 7px', borderRadius: 10, cursor: 'pointer', fontSize: 10, fontWeight: 600,
                    background: filterType === k ? ACTIVITY_COLORS[k] : ACTIVITY_COLORS[k] + '18',
                    color: filterType === k ? '#fff' : ACTIVITY_COLORS[k], border: `1px solid ${ACTIVITY_COLORS[k]}44`
                  }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: filterType === k ? '#fff' : ACTIVITY_COLORS[k] }} />
                  {v} ({cnt})
                </div>
              })}
            </div>
          </Col>
        </Row>
      </div>

      {/* Navigation active */}
      {routeData && routeTarget && (
        <Alert style={{ marginBottom: 12, borderRadius: 8 }} type="info"
          message={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <b>🧭 Navigation : {routeTarget.nomCommercial}</b>
                <span style={{ marginLeft: 12, color: '#6b7280', fontSize: 12 }}>
                  📏 {formatDist(routeData.distance)}
                  {routeData.duration && ` — ⏱ ${formatDuration(routeData.duration)}`}
                </span>
              </div>
              <Space>
                <Button size="small" onClick={() => setNavDrawer(true)}>📋 Itinéraire</Button>
                <Button size="small" danger onClick={() => { setRouteData(null); setRouteTarget(null) }}>✕</Button>
              </Space>
            </div>
          } />
      )}

      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        {
          key: 'map', label: '🗺️ Carte',
          children: (
            <div style={{ position: 'relative' }}>
              {/* Barre recherche carte */}
              <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 1000, display: 'flex', gap: 6 }}>
                <Input placeholder="🔍 Rechercher sur la carte..." value={mapSearch} onChange={e => setMapSearch(e.target.value)}
                  style={{ width: 250, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }} allowClear />
                <Button icon={<AimOutlined />} onClick={getUserLocation}
                  style={{ borderRadius: 8, background: '#1a3c6e', color: '#fff', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}
                  title="Ma position" />
                <Button icon={<PlusOutlined />}
                  type={clickMode ? 'primary' : 'default'}
                  onClick={() => {
                    if (!clickMode) { setClickMode(true); setModal(m => ({ ...m, open: false })); message.info('Cliquez sur la carte pour placer le commerçant') }
                    else setClickMode(false)
                  }}
                  style={clickMode ? { background: '#2e7d32', border: 'none', borderRadius: 8 } : { borderRadius: 8 }}
                  title={clickMode ? "Annuler" : "Placer sur la carte"}>
                  {clickMode ? '✕' : '📍'}
                </Button>
              </div>

              <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 1000, background: 'rgba(255,255,255,0.95)', padding: '5px 10px', borderRadius: 8, fontSize: 11, fontWeight: 600, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
                📍 {mapFiltered.filter(c => c.latitude && c.longitude).length}/{mapFiltered.length}
              </div>

              {clickMode && (
                <div style={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 1000, background: '#2e7d32', color: '#fff', padding: '10px 20px', borderRadius: 24, fontWeight: 700, fontSize: 13, boxShadow: '0 4px 16px rgba(0,0,0,0.25)', pointerEvents: 'none' }}>
                  🗺️ Cliquez sur la carte pour placer le commerçant
                </div>
              )}

              <div style={{ height: 560, borderRadius: 12, overflow: 'hidden', border: clickMode ? '2px solid #2e7d32' : 'none', cursor: clickMode ? 'crosshair' : 'default' }}>
                <MapContainer center={GUELMA_CENTER} zoom={14} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />
                  <MapClickHandler active={clickMode} onAdd={handleMapClick} />
                  {flyTo && <FlyTo pos={flyTo} />}

                  {/* Polygons zones */}
                  {zones.map((z, i) => z.polygon?.length >= 3 && (
                    <Polygon key={z.id} positions={z.polygon}
                      pathOptions={{ color: ZONE_COLORS[i % ZONE_COLORS.length], fillColor: ZONE_COLORS[i % ZONE_COLORS.length], fillOpacity: 0.06, weight: 2, dashArray: '6,4' }}>
                      <Popup><b>{z.nom}</b><br /><span style={{ fontSize: 11 }}>{z.quartier}</span></Popup>
                    </Polygon>
                  ))}

                  {/* Itinéraire */}
                  {routeData?.coords && (
                    <Polyline positions={routeData.coords} pathOptions={{ color: '#1a3c6e', weight: 5, opacity: 0.85 }} />
                  )}

                  {/* Position agent */}
                  {userPos && <Marker position={userPos} icon={userIcon}><Popup><b>📍 Votre position</b></Popup></Marker>}

                  {/* Commerçants */}
                  {mapFiltered.filter(c => c.latitude && c.longitude).map(c => {
                    const isTarget = routeTarget?.id === c.id
                    const color = ACTIVITY_COLORS[c.typeActivite] || '#999'
                    return (
                      <Marker key={c.id} position={[c.latitude, c.longitude]} icon={makeIcon(color, isTarget ? 38 : 26)}>
                        <Popup>
                          <div style={{ fontFamily: 'Inter,sans-serif', minWidth: 185 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                              <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                              <b style={{ color: '#1a3c6e', fontSize: 13 }}>{c.nomCommercial}</b>
                            </div>
                            <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 1 }}>👤 {c.nomGerant}</div>
                            <div style={{ fontSize: 11, marginBottom: 1 }}>🏷️ {TYPE_ACTIVITE[c.typeActivite]}</div>
                            {c.numRegistreCommerce && <div style={{ fontSize: 11, marginBottom: 5 }}>🔢 {c.numRegistreCommerce}</div>}
                            <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                              <button onClick={() => openDetail(c)} style={{ flex: 1, padding: '4px', background: '#1a3c6e', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}>📊 Détails</button>
                              <button onClick={() => navigateTo(c)} style={{ flex: 1, padding: '4px', background: '#2e7d32', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}>🧭 Itinéraire</button>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    )
                  })}
                </MapContainer>
              </div>

              {/* Légende */}
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {Object.entries(TYPE_ACTIVITE).map(([k, v]) => {
                  const n = mapFiltered.filter(c => c.typeActivite === k && c.latitude).length
                  if (!n) return null
                  return <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: ACTIVITY_COLORS[k] }} />
                    <span style={{ fontSize: 10, color: '#374151' }}>{v} ({n})</span>
                  </div>
                })}
              </div>
            </div>
          )
        },
        {
          key: 'table', label: '📋 Liste',
          children: (
            <div className="stat-card">
              <Table dataSource={commercants} columns={columns} rowKey="id" loading={loading}
                locale={{ emptyText: 'Aucun commerçant' }} pagination={{ pageSize: 12, showTotal: t => `${t} commerçant(s)` }} />
            </div>
          )
        },
        {
          key: 'stats', label: '📊 Stats',
          children: <StatsView commercants={commercants} zones={zones} />
        }
      ]} />

      {/* ═══ MODAL AJOUT SIMPLIFIÉ ═══ */}
      <Modal open={modal.open}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>{modal.record ? 'Modifier' : '🏪 Nouveau commerçant'}</span>}
        onOk={handleSave}
        onCancel={() => { setModal({ open: false, record: null }); setPendingCoords(null); setDetectedZone(null) }}
        okText={modal.record ? 'Enregistrer' : 'Ajouter'} cancelText="Annuler" width={560}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={12}>
            <Col xs={12}><Form.Item name="nomCommercial" label="Nom du local / Raison sociale" rules={[{ required: true }]}><Input placeholder="Boucherie Ben Ali" /></Form.Item></Col>
            <Col xs={12}><Form.Item name="nomGerant" label="Nom du gérant" rules={[{ required: true }]}><Input placeholder="Ahmed Ben Ali" /></Form.Item></Col>
            <Col xs={12}><Form.Item name="typeActivite" label="Activité commerciale" rules={[{ required: true }]}>
              <Select options={Object.entries(TYPE_ACTIVITE).map(([k, v]) => ({ value: k, label: v }))} />
            </Form.Item></Col>
            <Col xs={12}><Form.Item name="numRegistreCommerce" label="N° Registre de commerce"><Input placeholder="16/00-0000000" /></Form.Item></Col>
            <Col xs={12}><Form.Item name="telephone" label="Téléphone"><Input placeholder="0551000000" /></Form.Item></Col>

            {/* Zone auto-détectée */}
            <Col xs={12}>
              <Form.Item name="zoneId" label={
                <span>Zone {detectedZone && <Tag color="green" style={{ marginLeft: 4, fontSize: 10 }}>✓ Auto-détectée</Tag>}</span>
              } rules={[{ required: true, message: 'Zone requise' }]}>
                <Select options={zones.map(z => ({ value: z.id, label: z.nom }))} placeholder="Auto ou sélectionner" />
              </Form.Item>
            </Col>

            {/* GPS */}
            <Col xs={24}>
              <div style={{ padding: '10px 14px', background: '#e8f0fe', borderRadius: 8, marginBottom: 4 }}>
                <div style={{ fontWeight: 700, fontSize: 12, color: '#1a3c6e', marginBottom: 8 }}>
                  📍 Localisation GPS
                  {pendingCoords && <Tag color="green" style={{ marginLeft: 8, fontSize: 10 }}>✓ Pointé sur la carte</Tag>}
                </div>
                <Row gutter={8} align="middle">
                  <Col xs={9}><Form.Item name="latitude" style={{ marginBottom: 0 }}><Input placeholder="Latitude" type="number" step="0.000001" onChange={async e => { const lat = parseFloat(e.target.value); const lng = parseFloat(form.getFieldValue('longitude')); if (lat && lng) await detectZone(lat, lng) }} /></Form.Item></Col>
                  <Col xs={9}><Form.Item name="longitude" style={{ marginBottom: 0 }}><Input placeholder="Longitude" type="number" step="0.000001" onChange={async e => { const lng = parseFloat(e.target.value); const lat = parseFloat(form.getFieldValue('latitude')); if (lat && lng) await detectZone(lat, lng) }} /></Form.Item></Col>
                  <Col xs={6}>
                    <Button block icon={<AimOutlined />}
                      onClick={() => { setModal(m => ({ ...m, open: false })); setClickMode(true); setActiveTab('map'); message.info('Cliquez sur la carte') }}
                      style={{ background: '#1a3c6e', color: '#fff', border: 'none' }}>
                      🗺️
                    </Button>
                  </Col>
                </Row>
                <div style={{ fontSize: 11, color: '#6b7280', marginTop: 4 }}>
                  💡 Cliquez 🗺️ pour pointer sur la carte — la zone est détectée automatiquement
                </div>
              </div>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* ═══ DRAWER ITINÉRAIRE ═══ */}
      <Drawer open={navDrawer} onClose={() => setNavDrawer(false)}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>🧭 Itinéraire vers {routeTarget?.nomCommercial}</span>}
        width={380}>
        {routeData && routeTarget && (
          <div>
            {/* Résumé */}
            <div style={{ padding: '14px 16px', background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', borderRadius: 10, color: '#fff', marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                🏪 {routeTarget.nomCommercial}
              </div>
              <div style={{ fontSize: 11, opacity: 0.85, marginBottom: 8 }}>{routeTarget.adresse}</div>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{formatDist(routeData.distance)}</div>
                  <div style={{ fontSize: 10, opacity: 0.8 }}>Distance</div>
                </div>
                {routeData.duration && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 22, fontWeight: 800 }}>{formatDuration(routeData.duration)}</div>
                    <div style={{ fontSize: 10, opacity: 0.8 }}>Durée à pied</div>
                  </div>
                )}
              </div>
            </div>

            {/* Étapes */}
            {routeData.steps?.length > 0 ? (
              <div>
                <div style={{ fontWeight: 700, color: '#1a3c6e', marginBottom: 10, fontSize: 13 }}>📋 Instructions détaillées</div>
                <div style={{ maxHeight: 420, overflowY: 'auto' }}>
                  {routeData.steps.map((step, i) => (
                    <div key={i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid #f3f4f6', alignItems: 'flex-start' }}>
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: i === routeData.steps.length - 1 ? '#2e7d32' : '#e3f2fd', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>
                        {i === 0 ? '🚶' : i === routeData.steps.length - 1 ? '🎯' : i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#1a1a2e' }}>
                          {translateManeuver(step)}
                        </div>
                        {step.name && <div style={{ fontSize: 11, color: '#2e75b6', fontWeight: 500 }}>sur {step.name}</div>}
                        <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2 }}>
                          {step.distance > 0 && formatDist(step.distance)}
                          {step.distance > 0 && step.duration && ' — '}
                          {step.duration > 0 && formatDuration(step.duration)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <Alert type="warning" showIcon message="Itinéraire détaillé non disponible — ligne droite affichée sur la carte" />
            )}

            <div style={{ marginTop: 16 }}>
              <Button block type="primary" icon={<CompassOutlined />}
                onClick={() => { setNavDrawer(false); setFlyTo([routeTarget.latitude, routeTarget.longitude]) }}
                style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
                Voir sur la carte
              </Button>
            </div>
          </div>
        )}
        {loadingRoute && <div style={{ textAlign: 'center', padding: 40 }}><Spin /><div style={{ marginTop: 8, color: '#6b7280' }}>Calcul de l&apos;itinéraire...</div></div>}
      </Drawer>

      {/* ═══ DRAWER DÉTAIL ═══ */}
      <Drawer open={!!detailDrawer} onClose={() => { setDetailDrawer(null); setDetailData(null) }}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>🏪 {detailDrawer?.nomCommercial}</span>}
        width={420}
        extra={<Button icon={<CompassOutlined />} type="primary" style={{ background: '#2e7d32', border: 'none' }} onClick={() => { navigateTo(detailDrawer); setDetailDrawer(null) }}>Naviguer</Button>}>
        {detailDrawer && (
          <div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
              <Tag style={{ background: ACTIVITY_COLORS[detailDrawer.typeActivite] + '22', color: ACTIVITY_COLORS[detailDrawer.typeActivite], border: 'none', fontWeight: 700 }}>{TYPE_ACTIVITE[detailDrawer.typeActivite]}</Tag>
              <Tag color="geekblue">{detailDrawer.zone?.nom}</Tag>
              <Tag color={detailDrawer.ajouteDepuisTerrain ? 'orange' : 'blue'}>{detailDrawer.ajouteDepuisTerrain ? 'Terrain' : 'Bureau'}</Tag>
            </div>
            {[['👤 Gérant', detailDrawer.nomGerant], ['🔢 RC', detailDrawer.numRegistreCommerce || '—'], ['📍 Adresse', detailDrawer.adresse || '—'], ['📞 Tél.', detailDrawer.telephone || '—'], ['🌐 GPS', detailDrawer.latitude ? `${detailDrawer.latitude.toFixed(5)}, ${detailDrawer.longitude.toFixed(5)}` : 'Non localisé']].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', gap: 12, padding: '7px 0', borderBottom: '1px solid #f0f0f0' }}>
                <span style={{ fontWeight: 600, color: '#6b7280', minWidth: 90, fontSize: 12 }}>{l}</span>
                <span style={{ color: '#1a1a2e', fontSize: 12 }}>{v}</span>
              </div>
            ))}
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 700, color: '#1a3c6e', marginBottom: 8, fontSize: 13 }}>📊 Historique</div>
              {detailData ? (
                <div>
                  <Row gutter={[8, 8]} style={{ marginBottom: 10 }}>
                    {[{ label: 'Contrôles', val: detailData.fichesActivite?.length || 0, color: '#1a3c6e', bg: '#e3f2fd' },
                    { label: 'Violations', val: detailData.violations?.length || 0, color: '#c62828', bg: '#ffebee' },
                    { label: 'Conformes', val: detailData.fichesActivite?.filter(f => f.resultat === 'CONFORME').length || 0, color: '#2e7d32', bg: '#e8f5e9' }
                    ].map(s => (
                      <Col xs={8} key={s.label}><div style={{ textAlign: 'center', padding: 8, background: s.bg, borderRadius: 8 }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.val}</div>
                        <div style={{ fontSize: 10, color: '#6b7280' }}>{s.label}</div>
                      </div></Col>
                    ))}
                  </Row>
                  {detailData.fichesActivite?.length === 0 && <Alert type="warning" showIcon message="Aucun contrôle effectué" style={{ fontSize: 12 }} />}
                  {detailData.fichesActivite?.slice(0, 4).map((f, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', background: i % 2 === 0 ? '#f8fafc' : '#fff', borderRadius: 5, marginBottom: 2, fontSize: 11 }}>
                      <span>{dayjs(f.dateVisite).format('DD/MM/YYYY')}</span>
                      <span style={{ color: '#6b7280' }}>{f.agent?.utilisateur?.prenom} {f.agent?.utilisateur?.nom}</span>
                      <Tag color={{ CONFORME: 'green', NON_CONFORME: 'red', AVERTISSEMENT: 'orange' }[f.resultat]} style={{ fontSize: 10, margin: 0 }}>
                        {f.resultat === 'CONFORME' ? '✓' : f.resultat === 'NON_CONFORME' ? '✗' : '⚠'}
                      </Tag>
                    </div>
                  ))}
                </div>
              ) : <div style={{ textAlign: 'center', color: '#9ca3af', padding: 16 }}>Chargement...</div>}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  )
}

function StatsView({ commercants, zones }) {
  const nonControles = commercants.filter(c => !c._count?.fichesActivite || c._count.fichesActivite === 0)
  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <div className="stat-card">
            <div style={{ fontWeight: 700, color: '#1a3c6e', marginBottom: 12, fontSize: 13 }}>📊 Par activité</div>
            {Object.entries(TYPE_ACTIVITE).map(([k, v]) => {
              const cnt = commercants.filter(c => c.typeActivite === k).length
              if (!cnt) return null
              const viol = commercants.filter(c => c.typeActivite === k && c._count?.violations > 0).length
              return <div key={k} style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: ACTIVITY_COLORS[k], display: 'inline-block' }} />
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{v}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <Tag style={{ margin: 0, fontSize: 10 }}>{cnt}</Tag>
                    {viol > 0 && <Tag color="red" style={{ margin: 0, fontSize: 10 }}>⚠ {viol}</Tag>}
                  </div>
                </div>
                <Progress percent={Math.round(cnt / commercants.length * 100)} strokeColor={ACTIVITY_COLORS[k]} showInfo={false} size="small" />
              </div>
            })}
          </div>
        </Col>
        <Col xs={24} lg={12}>
          <div className="stat-card">
            <div style={{ fontWeight: 700, color: '#c62828', marginBottom: 12, fontSize: 13 }}>⚠️ Non contrôlés ({nonControles.length})</div>
            {nonControles.length === 0 ? <Alert type="success" message="Tous contrôlés !" showIcon /> :
              <Table dataSource={nonControles} rowKey="id" size="small" pagination={{ pageSize: 6 }}
                columns={[
                  { title: 'Nom', dataIndex: 'nomCommercial', render: v => <b style={{ color: '#1a3c6e', fontSize: 12 }}>{v}</b> },
                  { title: 'Activité', dataIndex: 'typeActivite', render: v => <Tag color="blue" style={{ fontSize: 10 }}>{TYPE_ACTIVITE[v]}</Tag> },
                  { title: 'Zone', key: 'zone', render: r => <span style={{ fontSize: 11 }}>{r.zone?.nom || '—'}</span> },
                  { title: 'Ajouté', dataIndex: 'createdAt', render: v => <span style={{ fontSize: 11 }}>{dayjs(v).format('DD/MM/YYYY')}</span> },
                ]} />}
          </div>
        </Col>
      </Row>
    </div>
  )
}