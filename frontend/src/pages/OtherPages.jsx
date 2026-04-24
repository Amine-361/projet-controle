import React, { useState, useEffect } from 'react'
import { Table, Button, Modal, Form, Input, Select, DatePicker, Space, message, Tag, Row, Col, Alert, Spin, Tooltip } from 'antd'
import { PlusOutlined, EditOutlined, FileTextOutlined, WarningOutlined, CalendarOutlined, BulbOutlined, BarChartOutlined, CheckOutlined, ReloadOutlined, FilePdfOutlined, HistoryOutlined, EyeOutlined } from '@ant-design/icons'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { ordreMissionAPI, ficheActiviteAPI, violationAPI, brigadeAPI, zoneAPI, recommandationAPI, planControleAPI, statistiqueAPI, journalAPI } from '../services/api'
import { TYPE_MISSION, STATUT_MISSION, TYPE_ACTIVITE, TYPE_VIOLATION, GRAVITE, NATURE_CONTROLE, RESULTAT_CONTROLE, PERIODE_SENSIBLE } from '../utils/constants'
import { generateOrdreMissionPDF, generateMissionsRapportPDF, generateViolationsRapportPDF, generatePVPDF, generateFicheActivitePDF, generatePlanControlePDF } from '../utils/pdfGenerator'
import PDFButton from '../components/PDFButton'
import useAuthStore from '../store/authStore'
import dayjs from 'dayjs'

const ROLE_LABELS = { CHEF_SERVICE: 'Chef de Service', CHEF_BUREAU: 'Chef de Bureau', CHEF_BRIGADE: 'Chef de Brigade', AGENT: 'Agent' }
const ROLE_COLORS = { CHEF_SERVICE: '#1a3c6e', CHEF_BUREAU: '#e65100', CHEF_BRIGADE: '#2e7d32', AGENT: '#6a1b9a' }

// ══ ORDRES DE MISSION ══════════════════════════
export function MissionsPage() {
  const [missions, setMissions] = useState([])
  const [brigades, setBrigades] = useState([])
  const [zones, setZones] = useState([])
  const [agents, setAgents] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingAgents, setLoadingAgents] = useState(false)
  const [modal, setModal] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewData, setPreviewData] = useState(null)
  const [form] = Form.useForm()
  const { user } = useAuthStore()
  const canCreate = ['CHEF_SERVICE', 'CHEF_BUREAU'].includes(user?.role)
  const isChefBrigade = user?.role === 'CHEF_BRIGADE'

  useEffect(() => { loadAll() }, [])
  const loadAll = async () => {
    setLoading(true)
    try {
      const [mRes, brRes, zRes] = await Promise.all([ordreMissionAPI.getAll(), brigadeAPI.getAll(), zoneAPI.getAll()])
      setMissions(mRes.data.data || []); setBrigades(brRes.data.data || []); setZones(zRes.data.data || [])
    } catch (e) { message.error('Erreur de chargement') }
    setLoading(false)
  }

  const onBrigadeChange = async (brigadeId) => {
    form.setFieldValue('agentIds', [])
    setAgents([])
    if (!brigadeId) {
      form.setFieldValue('zoneId', undefined)
      return
    }

    // Auto-fill zoneId based on brigade's active assignment
    const selectedBrigade = brigades.find(b => b.id === brigadeId)
    const activeZone = selectedBrigade?.affectationsZone?.find(a => a.actif)?.zoneId
    if (activeZone) {
      form.setFieldValue('zoneId', activeZone)
    } else {
      form.setFieldValue('zoneId', undefined)
    }

    setLoadingAgents(true)
    try {
      const res = await ordreMissionAPI.getAgentsByBrigade(brigadeId)
      setAgents(res.data.data || [])
    } catch (e) { message.warning('Impossible de charger les agents de cette brigade') }
    setLoadingAgents(false)
  }

  const showPreview = async () => {
    try {
      const vals = await form.validateFields()
      // On enrichit les données pour l'aperçu
      const b = brigades.find(x => x.id === vals.brigadeId)
      const z = zones.find(x => x.id === vals.zoneId)
      const selectedAgents = agents.filter(a => vals.agentIds?.includes(a.id))
      
      setPreviewData({
        ...vals,
        reference: 'PROVISOIRE',
        brigade: b,
        zone: z,
        missionAgents: selectedAgents.map(a => ({ agent: a })),
        createur: user
      })
      setPreviewOpen(true)
    } catch (e) { }
  }

  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      await ordreMissionAPI.create({ ...vals, dateMission: vals.dateMission?.toISOString() })
      message.success("Ordre de mission créé"); setModal(false); setPreviewOpen(false); setPreviewData(null); form.resetFields(); setAgents([]); loadAll()
    } catch (e) { if (e.errorFields) return; message.error(e.response?.data?.message || 'Erreur') }
  }

  const cols = [
    { title: 'Référence', dataIndex: 'reference', render: v => <b style={{ color: '#1a3c6e' }}>{v}</b> },
    { title: 'Date', dataIndex: 'dateMission', render: v => dayjs(v).format('DD/MM/YYYY') },
    { title: 'Type', dataIndex: 'typeMission', render: v => <Tag>{TYPE_MISSION[v] || v}</Tag> },
    { title: 'Brigade', key: 'brigade', render: r => r.brigade?.nom || '—' },
    { title: 'Zone', key: 'zone', render: r => r.zone?.nom || '—' },
    { title: 'Agents', key: 'agents', render: r => <Tag>{r.missionAgents?.length || 0} agent(s)</Tag> },
    {
      title: 'Statut', dataIndex: 'statut', render: (v, r) => (
        canCreate
          ? <Select size="small" value={v} style={{ width: 130 }}
            onChange={val => ordreMissionAPI.updateStatut(r.id, val).then(() => { message.success('Statut mis à jour'); loadAll() }).catch(() => message.error('Erreur'))}
            options={Object.entries(STATUT_MISSION).map(([k, l]) => ({ value: k, label: l }))} />
          : <Tag color={{ EN_ATTENTE: 'orange', EN_COURS: 'blue', TERMINEE: 'green', ANNULEE: 'red' }[v]}>{STATUT_MISSION[v] || v}</Tag>
      )
    },
    {
      title: 'Actions', key: 'actions', render: (_, r) => {
        const isParticipant = r.missionAgents?.some(ma => ma.agent?.utilisateurId === user?.id)
        const canStart = r.statut === 'EN_ATTENTE' && isParticipant
        
        return (
          <Space>
            {canStart && (
              <Button size="small" type="primary" icon={<PlusOutlined />} 
                style={{ background: '#2e7d32', border: 'none' }}
                onClick={() => ordreMissionAPI.commencer(r.id).then(() => { message.success('Mission démarrée'); loadAll() }).catch(() => message.error('Erreur'))}>
                Démarrer
              </Button>
            )}
            <Button size="small" icon={<EyeOutlined />} style={{ color: '#1a3c6e', borderColor: '#1a3c6e' }} 
              onClick={() => { setPreviewData(r); setPreviewOpen(true) }}>Aperçu</Button>
            <Button size="small" icon={<FilePdfOutlined />} style={{ color: '#c62828', borderColor: '#c62828' }} onClick={() => generateOrdreMissionPDF(r)}>PDF</Button>
          </Space>
        )
      }
    }
  ]

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <FileTextOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>Ordres de Mission</h1>
          <Tag color="blue">{missions.length} ordre(s)</Tag>
        </div>
        <Space>
          <PDFButton label="Rapport PDF" onClick={() => generateMissionsRapportPDF(missions)} />
          {canCreate && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setAgents([]); setModal(true) }}
              style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
              Créer un ordre de mission
            </Button>
          )}
        </Space>
      </div>

      {isChefBrigade && (
        <Alert style={{ marginBottom: 12, borderRadius: 8 }} type="info" showIcon
          message="Mode consultation — Vous consultez les ordres de mission de votre brigade." />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        {Object.entries(STATUT_MISSION).map(([k, lbl]) => (
          <Col xs={6} key={k}>
            <div className="stat-card" style={{ textAlign: 'center', padding: '12px 8px' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: { EN_ATTENTE: '#e65100', EN_COURS: '#2e75b6', TERMINEE: '#2e7d32', ANNULEE: '#c62828' }[k] }}>{missions.filter(m => m.statut === k).length}</div>
              <div style={{ fontSize: 11, color: '#6b7280' }}>{lbl}</div>
            </div>
          </Col>
        ))}
      </Row>

      <div className="stat-card">
        <Table dataSource={missions} columns={cols} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucun ordre de mission' }} pagination={{ pageSize: 10 }} />
      </div>

      {canCreate && (
        <Modal open={modal} title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>Créer un ordre de mission</span>}
          onOk={showPreview} onCancel={() => { setModal(false); setAgents([]) }} okText="Aperçu avant création" cancelText="Annuler" width={600}>
          <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
            <Row gutter={12}>
              <Col xs={12}><Form.Item name="dateMission" label="Date de mission" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" /></Form.Item></Col>
              <Col xs={12}><Form.Item name="typeMission" label="Type de mission" rules={[{ required: true }]}><Select options={Object.entries(TYPE_MISSION).map(([k, v]) => ({ value: k, label: v }))} /></Form.Item></Col>
              <Col xs={12}>
                <Form.Item name="brigadeId" label="Brigade" rules={[{ required: true }]}>
                  <Select options={brigades.map(b => ({ value: b.id, label: b.nom }))} onChange={onBrigadeChange} placeholder="Sélectionner une brigade" />
                </Form.Item>
              </Col>
              <Col xs={12}><Form.Item name="zoneId" label="Zone" rules={[{ required: true }]}><Select disabled placeholder="Zone de la brigade" options={zones.map(z => ({ value: z.id, label: z.nom }))} /></Form.Item></Col>
              <Col xs={24}>
                <Form.Item name="agentIds" label={
                  <span>Agents participants <span style={{ color: '#9ca3af', fontSize: 11 }}>— seulement les agents de la brigade choisie</span></span>
                }>
                  <Select mode="multiple" loading={loadingAgents}
                    disabled={agents.length === 0}
                    options={agents.map(a => ({ value: a.id, label: `${a.utilisateur?.prenom} ${a.utilisateur?.nom} — ${a.grade}` }))}
                    placeholder={agents.length === 0 ? "Choisissez d'abord une brigade" : "Sélectionner les agents"} />
                </Form.Item>
              </Col>
              <Col xs={12}><Form.Item name="moyenTransport" label="Moyen de transport"><Input placeholder="Véhicule de service" /></Form.Item></Col>
              <Col xs={24}><Form.Item name="objectif" label="Objectif de la mission" rules={[{ required: true }]}><Input.TextArea rows={2} /></Form.Item></Col>
              <Col xs={24}><Form.Item name="notes" label="Notes"><Input.TextArea rows={2} /></Form.Item></Col>
            </Row>
          </Form>
        </Modal>
      )}

      {/* ═══ MODAL APERÇU MISSION ═══ */}
      <Modal open={previewOpen} onCancel={() => setPreviewOpen(false)} width={860}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>📄 Aperçu de l&apos;Ordre de Mission</span>}
        footer={[
          <Button key="back" onClick={() => setPreviewOpen(false)}>Retour</Button>,
          <Button key="pdf" icon={<FilePdfOutlined />} onClick={() => generateOrdreMissionPDF(previewData)}>Télécharger PDF</Button>,
          previewData?.reference === 'PROVISOIRE' && (
            <Button key="submit" type="primary" onClick={handleSave} style={{ background: '#2e7d32', border: 'none' }}>Confirmer et Créer</Button>
          )
        ].filter(Boolean)}>
        {previewData && <MissionPreview mission={previewData} />}
      </Modal>
    </div>
  )
}

// ── Mission Preview Component ──
function MissionPreview({ mission }) {
  const agents = mission.missionAgents || []
  
  const CELL = { border: '1px solid #bdc3c7', padding: '6px 8px', fontSize: 11, verticalAlign: 'middle' }
  const HDR = { ...CELL, background: '#f8fafc', fontWeight: 700, color: '#64748b' }

  return (
    <div style={{ background: '#fff', padding: '30px 40px', fontFamily: 'Arial,sans-serif', fontSize: 11, color: '#000', direction: 'ltr', boxShadow: '0 0 20px rgba(0,0,0,0.1)', maxWidth: '800px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ background: '#1a3c6e', color: '#fff', padding: '15px', textAlign: 'center', borderRadius: '4px 4px 0 0' }}>
         <div style={{ fontSize: 10, fontWeight: 700 }}>République Algérienne Démocratique et Populaire</div>
         <div style={{ fontSize: 9, marginTop: 4 }}>Ministère du Commerce Intérieur et de la Régulation du Marché National</div>
         <div style={{ fontSize: 10, fontWeight: 700, marginTop: 4 }}>Direction du Commerce — Wilaya de Guelma</div>
         <div style={{ fontSize: 9, marginTop: 2 }}>Service de Contrôle des Pratiques Commerciales et des Pratiques Anticoncurrentielles</div>
      </div>
      
      <div style={{ background: '#2e75b6', color: '#fff', padding: '10px', textAlign: 'center', fontWeight: 800, fontSize: 14, margin: '10px 0' }}>
        ORDRE DE MISSION
        <div style={{ fontSize: 10, fontWeight: 400 }}>Référence : {mission.reference || 'EN ATTENTE'}</div>
      </div>

      <div style={{ fontWeight: 800, color: '#1a3c6e', marginBottom: 8, borderBottom: '2px solid #1a3c6e', paddingBottom: 2 }}>
        INFORMATIONS GÉNÉRALES
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
        <tbody>
          <tr>
            <td style={HDR} width="180">Référence</td>
            <td style={CELL}><b>{mission.reference}</b></td>
            <td style={HDR} width="180">Date de mission</td>
            <td style={CELL}>{dayjs(mission.dateMission).format('DD/MM/YYYY')}</td>
          </tr>
          <tr>
            <td style={HDR}>Type de mission</td>
            <td style={CELL}>{TYPE_MISSION[mission.typeMission] || mission.typeMission}</td>
            <td style={HDR}>Statut</td>
            <td style={CELL}>{STATUT_MISSION[mission.statut] || mission.statut || 'EN ATTENTE'}</td>
          </tr>
          <tr>
            <td style={HDR}>Brigade</td>
            <td style={CELL}>{mission.brigade?.nom || '—'}</td>
            <td style={HDR}>Zone de contrôle</td>
            <td style={CELL}>{mission.zone?.nom || '—'}</td>
          </tr>
          <tr>
            <td style={HDR}>Moyen de transport</td>
            <td style={CELL}>{mission.moyenTransport || 'Véhicule de service'}</td>
            <td style={HDR}>Créé par</td>
            <td style={CELL}>{mission.createur ? `${mission.createur.prenom} ${mission.createur.nom}` : '—'}</td>
          </tr>
        </tbody>
      </table>

      <div style={{ fontWeight: 800, color: '#1a3c6e', marginBottom: 8, borderBottom: '2px solid #1a3c6e', paddingBottom: 2 }}>
        ÉQUIPE ASSIGNÉE
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
        <thead>
          <tr>
            <th style={{ ...HDR, background: '#f1f5f9', textAlign: 'center' }}>Agent</th>
            <th style={{ ...HDR, background: '#f1f5f9', textAlign: 'center' }}>Grade / Fonction</th>
            <th style={{ ...HDR, background: '#f1f5f9', textAlign: 'center' }}>Matricule</th>
          </tr>
        </thead>
        <tbody>
          {agents.length > 0 ? agents.map((ma, i) => (
            <tr key={i}>
              <td style={{ ...CELL, textAlign: 'center' }}>{ma.agent?.utilisateur?.prenom} {ma.agent?.utilisateur?.nom}</td>
              <td style={{ ...CELL, textAlign: 'center' }}>{ma.agent?.grade || 'Agent'}</td>
              <td style={{ ...CELL, textAlign: 'center' }}>{ma.agent?.matricule || '—'}</td>
            </tr>
          )) : (
            <tr><td colSpan="3" style={{ ...CELL, textAlign: 'center', color: '#888' }}>Aucun agent assigné</td></tr>
          )}
        </tbody>
      </table>

      <div style={{ fontWeight: 800, color: '#1a3c6e', marginBottom: 8, borderBottom: '2px solid #1a3c6e', paddingBottom: 2 }}>
        OBJECTIF & NOTES
      </div>
      <div style={{ border: '1px solid #bdc3c7', padding: '15px', minHeight: '80px', marginBottom: 20, fontSize: 10 }}>
        <div style={{ fontWeight: 700, marginBottom: 5 }}>Objectif :</div>
        <div style={{ marginBottom: 10 }}>{mission.objectif || '—'}</div>
        <div style={{ fontWeight: 700, marginBottom: 5 }}>Notes complémentaires :</div>
        <div>{mission.notes || '—'}</div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 40 }}>
        <div style={{ textAlign: 'center', border: '1px solid #bdc3c7', padding: '15px', width: '200px' }}>
          <div style={{ fontWeight: 700, fontSize: 10, marginBottom: 40 }}>Cachet et Signature</div>
          <div style={{ borderTop: '1px solid #eee' }} />
        </div>
      </div>
    </div>
  )
}

// ══ VIOLATIONS ═════════════════════════════════
export function ViolationsPage() {
  const [violations, setViolations] = useState([])
  const [loading, setLoading] = useState(true)
  const [pvModal, setPvModal] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewData, setPreviewData] = useState(null)
  const [pvForm] = Form.useForm()
  const { user } = useAuthStore()
  const [saving, setSaving] = useState(false)
  const canCreatePV = user?.role === 'AGENT' || user?.role === 'CHEF_BRIGADE'

  const load = () => violationAPI.getAll().then(r => setViolations(r.data.data || [])).catch(() => { }).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const closePreview = () => {
    setPreviewOpen(false)
    if (pvModal?.pv) { // Si c'est un PV existant qu'on visualisait
      setPvModal(null)
      setPreviewData(null)
    }
  }

  const showPreview = async () => {
    try {
      const vals = await pvForm.validateFields()
      setPreviewData({ ...vals, dateEtablissement: new Date() })
      setPreviewOpen(true)
    } catch (e) { }
  }

  const handlePV = async () => {
    setSaving(true)
    try {
      const vals = previewData
      // format date
      if (vals.dateRegistreCommerce) {
        vals.dateRegistreCommerce = dayjs(vals.dateRegistreCommerce).toISOString()
      }

      // Générer le PDF en base64 pour l'envoi par email
      const doc = generatePVPDF({ ...vals, numeroPv: 'ENVOI_EMAIL', dateEtablissement: new Date() }, pvModal, false)
      const pdfBase64 = doc.output('datauristring').split(',')[1]

      await violationAPI.createPV(pvModal.id, { ...vals, pdfBase64 })
      message.success('PV établi avec succès et envoyé par email')
      setPreviewOpen(false); setPvModal(null); setPreviewData(null); pvForm.resetFields(); load()
    } catch (e) { message.error(e.response?.data?.message || 'Erreur') }
    setSaving(false)
  }

  const cols = [
    { title: 'Commerçant', key: 'commercant', render: r => <b style={{ color: '#1a3c6e' }}>{r.commercant?.nomCommercial || '—'}</b> },
    { title: 'Type de violation', dataIndex: 'typeViolation', render: v => <Tag color="orange">{TYPE_VIOLATION[v] || v}</Tag> },
    { title: 'Gravité', dataIndex: 'gravite', render: v => <span className="badge" style={{ background: GRAVITE[v]?.bg, color: GRAVITE[v]?.color }}>{GRAVITE[v]?.label}</span> },
    { title: 'Amende', dataIndex: 'montantAmende', render: v => v ? `${v} DA` : '—' },
    {
      title: 'Statut', dataIndex: 'statut', render: v => (
        <Tag color={{ EN_COURS: 'blue', PV_ETABLI: 'orange', TRANSMIS: 'purple', CLOTURE: 'green' }[v]}>
          {{ EN_COURS: 'En cours', PV_ETABLI: 'PV établi', TRANSMIS: 'Transmis', CLOTURE: 'Clôturé' }[v] || v}
        </Tag>
      )
    },
    { title: 'N° PV', key: 'pv', render: r => r.pv?.numeroPv ? <code style={{ background: '#fff3e0', padding: '2px 6px', borderRadius: 4 }}>{r.pv.numeroPv}</code> : '—' },
    {
      title: 'Actions', key: 'actions', render: (_, r) => (
        <Space>
          {!r.pv && canCreatePV && <Button size="small" type="primary" ghost icon={<FileTextOutlined />} onClick={() => setPvModal(r)}>Établir PV</Button>}
          {!r.pv && !canCreatePV && <Tooltip title="Seuls les agents peuvent établir un PV"><Tag color="default">Lecture seule</Tag></Tooltip>}
          {r.pv && (
            <Button
              size="small"
              icon={<EyeOutlined />}
              style={{ color: '#1a3c6e', borderColor: '#1a3c6e' }}
              onClick={() => {
                setPreviewData(r.pv)
                setPvModal(r)
                setPreviewOpen(true)
              }}
            >
              Aperçu
            </Button>
          )}
        </Space>
      )
    }
  ]

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <WarningOutlined style={{ fontSize: 22, color: '#c62828' }} />
          <h1>Violations & PV de constatation</h1>
          <Tag color="red">{violations.length} violation(s)</Tag>
          <Tag color="orange">{violations.filter(v => v.pv).length} PV établi(s)</Tag>
        </div>
        <PDFButton label="Rapport PDF" onClick={() => generateViolationsRapportPDF(violations)} />
      </div>
      {!canCreatePV && (
        <Alert style={{ marginBottom: 12, borderRadius: 8 }} type="info" showIcon
          message="Mode consultation — Vous pouvez consulter les violations mais seuls les agents peuvent créer un PV." />
      )}
      <div className="stat-card">
        <Table dataSource={violations} columns={cols} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucune violation' }} pagination={{ pageSize: 12 }} />
      </div>
      <Modal open={!!pvModal && !pvModal.pv && !previewOpen} title={<span style={{ fontWeight: 700, color: '#c62828' }}>Établir un PV — {pvModal?.commercant?.nomCommercial}</span>}
        onOk={showPreview} onCancel={() => setPvModal(null)} okText="Aperçu du PV" cancelText="Annuler" width={800}>
        <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: 8, marginBottom: 16 }}>
          <b style={{ color: '#1a3c6e' }}>Mission N°{pvModal?.ficheActivite?.ordreMission?.reference}</b> — 
          Agents: {pvModal?.ficheActivite?.ordreMission?.missionAgents?.map(ma => `${ma.agent.utilisateur.prenom} ${ma.agent.utilisateur.nom}`).join(', ')}
        </div>
        
        <Form form={pvForm} layout="vertical">
          <Row gutter={12}>
            <Col xs={12}>
              <Form.Item name="lieuNaissance" label="Lieu de naissance" rules={[{ required: true }]}>
                <Input placeholder="Ex: Guelma" />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="anneeNaissance" label="Année de naissance" rules={[{ required: true }]}>
                <Input placeholder="Ex: 1985" />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="nomPere" label="Nom du père" rules={[{ required: true }]}>
                <Input placeholder="Nom du père" />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="nomMere" label="Nom de la mère" rules={[{ required: true }]}>
                <Input placeholder="Nom de la mère" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="adresseDomicile" label="Adresse du domicile (Personnel)" rules={[{ required: true }]}>
                <Input.TextArea rows={2} placeholder="Adresse personnelle du commerçant" />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="emailCommercant" label="Email du commerçant (Pour envoi PV)" rules={[{ type: 'email' }]}>
                <Input placeholder="email@exemple.com" />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="dateRegistreCommerce" label="Date du Registre de Commerce">
                <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder="Date RC" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="activites" label="Activités exercées" rules={[{ required: true }]}>
                <Input placeholder="Ex: Alimentation générale, boucherie..." />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="contenu" label="Notes et motif de l'infraction (Contenu du PV)" rules={[{ required: true, message: 'Contenu requis' }]}>
                <Input.TextArea rows={4} placeholder="Le présent procès-verbal constate la violation suivante..." />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* ═══ MODAL APERÇU PV ═══ */}
      <Modal open={previewOpen} onCancel={closePreview} width={860}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>📄 Aperçu du Procès-Verbal Officiel</span>}
        footer={[
          <Button key="back" onClick={closePreview}>Retour</Button>,
          <Button key="pdf" icon={<FilePdfOutlined />} onClick={() => generatePVPDF(previewData, pvModal)}>Télécharger PDF</Button>,
          pvModal && !pvModal.pv && (
            <Button key="submit" type="primary" loading={saving} onClick={handlePV} style={{ background: '#2e7d32', border: 'none' }}>
              Confirmer et Envoyer
            </Button>
          )
        ].filter(Boolean)}>
        {previewData && <PVPreview pv={previewData} violation={pvModal} />}
      </Modal>
    </div>
  )
}

// ══ FICHES D'ACTIVITE ══════════════════════════
// ── Fiche Officielle Style Moderne ──
function FicheOfficielle({ fiche }) {
  const rows = fiche.lignes || []
  const CELL = { border: '1px solid #bdc3c7', padding: '6px 8px', fontSize: 11, verticalAlign: 'middle' }
  const HDR = { ...CELL, background: '#1a3c6e', color: '#fff', fontWeight: 700, textAlign: 'center', fontSize: 10 }
  const SUBHDR = { ...CELL, background: '#2e75b6', color: '#fff', fontWeight: 600, fontSize: 10 }

  return (
    <div style={{ background: '#fff', padding: '20px 24px', fontFamily: 'Arial,sans-serif', fontSize: 11, color: '#000', direction: 'ltr' }}>

      {/* EN-TÊTE */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 8 }}>
        <tbody>
          <tr>
            <td style={{ width: '60%', verticalAlign: 'top' }}>
              <div style={{ fontSize: 10, fontWeight: 700 }}>République Algérienne Démocratique et Populaire</div>
              <div style={{ fontSize: 9.5 }}>Ministère du Commerce Intérieur et de la Régulation du Marché National</div>
              <div style={{ fontSize: 10, fontWeight: 700, marginTop: 2 }}>Direction du Commerce — Wilaya de Guelma</div>
              <div style={{ fontSize: 9, color: '#555' }}>Service de Contrôle des Pratiques Commerciales et des Pratiques Anticoncurrentielles</div>
            </td>
            <td style={{ width: '40%', textAlign: 'right', verticalAlign: 'top' }}>
              <div style={{ display: 'inline-block', border: '2px solid #1a3c6e', borderRadius: 6, padding: '6px 14px', textAlign: 'center' }}>
                <div style={{ fontSize: 8, color: '#666', marginBottom: 2 }}>N° Convocation</div>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#1a3c6e' }}>
                  {fiche.numConvocation ? String(fiche.numConvocation).padStart(4, "0") : "—"}
                </div>
              </div>
              <div style={{ marginTop: 6, fontSize: 9, color: '#555' }}>
                Date : <b>{new Date(fiche.dateVisite).toLocaleDateString("fr-FR")}</b>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ textAlign: "center", background: "#1a3c6e", color: "#fff", padding: "6px 0", borderRadius: 4, fontWeight: 800, fontSize: 13, marginBottom: 10 }}>
        FICHE D&apos;ACTIVITÉ JOURNALIÈRE DE CONTRÔLE
      </div>

      {/* INFOS MISSION */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
        <tbody>
          <tr>
            <td style={SUBHDR}>N° Ordre de Mission</td>
            <td style={CELL}><b style={{ color: "#1a3c6e" }}>{fiche.ordreMission?.reference || "—"}</b></td>
            <td style={SUBHDR}>Type de Mission</td>
            <td style={CELL}>{{ ROUTINE: "Contrôle de routine", PLAINTE: "Plainte", ORDRE_MINISTERE: "Ordre ministériel" }[fiche.ordreMission?.typeMission] || "—"}</td>
          </tr>
          <tr>
            <td style={SUBHDR}>Brigade</td>
            <td style={CELL}>{fiche.ordreMission?.brigade?.nom || "—"}</td>
            <td style={SUBHDR}>Zone de contrôle</td>
            <td style={CELL}>{fiche.ordreMission?.zone?.nom || "—"}</td>
          </tr>
        </tbody>
      </table>

      {/* ÉQUIPE */}
      <div style={{ marginBottom: 8, border: "1px solid #2e75b6", borderRadius: 4, overflow: "hidden" }}>
        <div style={{ background: "#2e75b6", color: "#fff", padding: "4px 10px", fontWeight: 700, fontSize: 10 }}>
          Équipe des agents participants à la mission
        </div>
        <div style={{ padding: "6px 10px", display: "flex", flexWrap: "wrap", gap: 8 }}>
          {(fiche.agentsParticipants || []).map((a, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 8px", background: "#e8f0fe", borderRadius: 12, fontSize: 10 }}>
              <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#1a3c6e", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700 }}>
                {a.prenom?.[0]}{a.nom?.[0]}
              </div>
              <span style={{ fontWeight: 600 }}>{a.prenom} {a.nom}</span>
              {a.matricule && <span style={{ color: "#888", fontSize: 9 }}>({a.matricule})</span>}
            </div>
          ))}
          {(!fiche.agentsParticipants || fiche.agentsParticipants.length === 0) && (
            <span style={{ color: "#888", fontSize: 10 }}>—</span>
          )}
        </div>
      </div>

      {/* TABLEAU AGENTS ÉCONOMIQUES */}
      <div style={{ fontWeight: 700, fontSize: 11, marginBottom: 4, color: "#1a3c6e", borderBottom: "2px solid #1a3c6e", paddingBottom: 2 }}>
        Liste des agents économiques contrôlés ({rows.length} établissement(s))
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 10 }}>
        <thead>
          <tr>
            <th style={{ ...HDR, width: 28 }}>N°</th>
            <th style={HDR}>Agent Économique</th>
            <th style={HDR}>N° RC</th>
            <th style={HDR}>Activité Commerciale</th>
            <th style={HDR}>Adresse Commerciale</th>
            <th style={HDR}>Nature du Contrôle</th>
            <th style={HDR}>Nature de l&apos;Infraction</th>
            <th style={HDR}>Résultat</th>
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? rows.map((lg, i) => (
            <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
              <td style={{ ...CELL, textAlign: "center", fontWeight: 700, color: "#1a3c6e" }}>{i + 1}</td>
              <td style={CELL}>
                <b>{lg.nomCommercial || "—"}</b>
                {lg.nomGerant && <div style={{ fontSize: 9, color: "#888" }}>{lg.nomGerant}</div>}
              </td>
              <td style={{ ...CELL, fontSize: 10 }}>{lg.numRegistreCommerce || "—"}</td>
              <td style={{ ...CELL, fontSize: 10 }}>{lg.typeActiviteLabel || "—"}</td>
              <td style={{ ...CELL, fontSize: 10 }}>{lg.localisationCommerciale || lg.adresse || "—"}</td>
              <td style={{ ...CELL, fontSize: 10 }}>{lg.natureControleLabel || "—"}</td>
              <td style={{ ...CELL, fontSize: 10, color: lg.natureInfraction ? "#c62828" : "#9ca3af" }}>
                {lg.natureInfraction || "Aucune"}
              </td>
              <td style={{
                ...CELL, textAlign: "center", fontWeight: 700, fontSize: 10,
                color: { CONFORME: "#2e7d32", NON_CONFORME: "#c62828", AVERTISSEMENT: "#e65100" }[lg.resultat]
              }}>
                {lg.resultat === "CONFORME" ? "✓ Conforme" : lg.resultat === "NON_CONFORME" ? "✗ Non conforme" : "⚠ Avertissement"}
              </td>
            </tr>
          )) : Array.from({ length: 5 }).map((_, i) => (
            <tr key={i}>
              <td style={{ ...CELL, textAlign: "center", color: "#ccc" }}>{i + 1}</td>
              {Array.from({ length: 7 }).map((_, j) => <td key={j} style={CELL}>&nbsp;</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      {/* RÉCAP */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 10 }}>
        <tbody>
          <tr>
            <td style={{ ...SUBHDR, width: "25%" }}>Nbre d&apos;établissements contrôlés</td>
            <td style={{ ...CELL, textAlign: "center", fontWeight: 800, color: "#1a3c6e", fontSize: 14 }}>{rows.length}</td>
            <td style={{ ...SUBHDR, width: "25%" }}>Infractions constatées</td>
            <td style={{ ...CELL, textAlign: "center", fontWeight: 800, color: "#c62828", fontSize: 14 }}>{rows.filter(r => r.natureInfraction).length}</td>
            <td style={{ ...SUBHDR, width: "25%" }}>Conformes</td>
            <td style={{ ...CELL, textAlign: "center", fontWeight: 700, color: "#2e7d32" }}>{rows.filter(r => r.resultat === "CONFORME").length}</td>
            <td style={{ ...SUBHDR, width: "25%" }}>Non conformes</td>
            <td style={{ ...CELL, textAlign: "center", fontWeight: 700, color: "#c62828" }}>{rows.filter(r => r.resultat === "NON_CONFORME").length}</td>
          </tr>
        </tbody>
      </table>

      {/* SIGNATURES */}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <tbody>
          <tr>
            <td style={{ ...CELL, textAlign: "center", width: "33%", padding: "10px 8px" }}>
              <div style={{ fontWeight: 700, color: "#1a3c6e", fontSize: 10, marginBottom: 4 }}>Signature des Agents</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, justifyContent: "center", marginBottom: 8 }}>
                {(fiche.agentsParticipants || []).map((a, i) => (
                  <span key={i} style={{ fontSize: 9, color: "#374151" }}>{a.prenom} {a.nom}{i < (fiche.agentsParticipants?.length || 0) - 1 ? " — " : ""}</span>
                ))}
              </div>
              <div style={{ borderTop: "1px solid #333" }}>&nbsp;</div>
            </td>
            <td style={{ ...CELL, textAlign: "center", width: "33%", padding: "10px 8px" }}>
              <div style={{ fontWeight: 700, color: "#1a3c6e", fontSize: 10, marginBottom: 4 }}>Chef de Brigade</div>
              <div style={{ height: 24 }}>&nbsp;</div>
              <div style={{ borderTop: "1px solid #333" }}>&nbsp;</div>
            </td>
            <td style={{ ...CELL, textAlign: "center", width: "34%", padding: "10px 8px" }}>
              <div style={{ fontWeight: 700, color: "#1a3c6e", fontSize: 10, marginBottom: 4 }}>Visa du Chef de Bureau</div>
              <div style={{ fontSize: 9, color: "#888", marginBottom: 8 }}>Cachet et signature</div>
              <div style={{ borderTop: "1px solid #333" }}>&nbsp;</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export function FichesActivitePage() {
  const [fiches, setFiches] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editModal, setEditModal] = useState({ open: false, fiche: null })
  const [viewFiche, setViewFiche] = useState(null)
  const [mesMissions, setMesMissions] = useState([])
  const [missionSelectee, setMissionSelectee] = useState(null)
  const [commercants, setCommercants] = useState([])
  const [lignes, setLignes] = useState([{
    commercantId: "", natureControle: "PRIX", resultat: "CONFORME",
    natureInfraction: "", localisationCommerciale: "", observations: ""
  }])
  const [saving, setSaving] = useState(false)
  const [editForm, setEditForm] = useState({})
  const { user } = useAuthStore()
  const canCreate = user?.role === "AGENT" || user?.role === "CHEF_BRIGADE"

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    try {
      const fRes = await ficheActiviteAPI.getAll()
      setFiches(fRes.data.data || [])
      if (canCreate) {
        const mRes = await ordreMissionAPI.getMesMissions()
        setMesMissions(mRes.data.data || [])
      }
      const { commercantAPI } = await import("../services/api")
      const cRes = await commercantAPI.getAll()
      setCommercants(cRes.data.data || [])
    } catch (e) { }
    setLoading(false)
  }

  const resetForm = () => {
    setModal(false)
    setMissionSelectee(null)
    setLignes([{ commercantId: "", natureControle: "PRIX", resultat: "CONFORME", natureInfraction: "", localisationCommerciale: "", observations: "" }])
  }

  const addLigne = () => setLignes(prev => [...prev, {
    commercantId: "", natureControle: "PRIX", resultat: "CONFORME", natureInfraction: "", localisationCommerciale: "", observations: ""
  }])
  const removeLigne = (i) => setLignes(prev => prev.filter((_, idx) => idx !== i))
  const updateLigne = (i, f, v) => setLignes(prev => prev.map((l, idx) => idx === i ? { ...l, [f]: v } : l))

  const onSelectCommercant = (i, cid) => {
    const c = commercants.find(x => x.id === cid)
    setLignes(prev => prev.map((l, idx) => idx === i
      ? { ...l, commercantId: cid, localisationCommerciale: c?.adresse || "" }
      : l
    ))
  }

  const handleSave = async () => {
    if (!missionSelectee) return message.warning("Sélectionnez une mission")
    const validLines = lignes.filter(l => l.commercantId)
    if (!validLines.length) return message.warning("Ajoutez au moins un agent économique")
    setSaving(true)
    try {
      for (const lg of validLines) {
        await ficheActiviteAPI.create({
          ordreMissionId: missionSelectee.id,
          commercantId: lg.commercantId,
          natureControle: lg.natureControle,
          resultat: lg.resultat,
          natureInfraction: lg.natureInfraction || null,
          localisationCommerciale: lg.localisationCommerciale || null,
          observations: lg.observations || null
        })
      }
      message.success(`✅ Fiche enregistrée pour toute l'équipe (${missionSelectee.missionAgents?.length || 1} agent(s)) !`)
      resetForm(); loadAll()
    } catch (e) { message.error(e.response?.data?.message || "Erreur") }
    setSaving(false)
  }

  // Vérifier si l'utilisateur peut modifier une fiche (s'il est dans la même mission)
  const canEditFiche = (fiche) => {
    if (!canCreate) return false
    const agentsDeLaMission = fiche.ordreMission?.missionAgents?.map(ma => ma.agent?.utilisateur) || []
    return agentsDeLaMission.some(a => a && `${a.prenom} ${a.nom}` === `${user.prenom} ${user.nom}`)
  }

  const openEdit = (fiche) => {
    setEditForm({
      id: fiche.id,
      natureControle: fiche.natureControle,
      resultat: fiche.resultat,
      natureInfraction: fiche.natureInfraction || "",
      localisationCommerciale: fiche.localisationCommerciale || fiche.commercant?.adresse || "",
      observations: fiche.observations || "",
      commercant: fiche.commercant
    })
    setEditModal({ open: true, fiche })
  }

  const handleEdit = async () => {
    setSaving(true)
    try {
      await ficheActiviteAPI.update(editForm.id, {
        natureControle: editForm.natureControle,
        resultat: editForm.resultat,
        natureInfraction: editForm.natureInfraction || null,
        localisationCommerciale: editForm.localisationCommerciale || null,
        observations: editForm.observations || null
      })
      message.success("Fiche modifiée avec succès")
      setEditModal({ open: false, fiche: null }); loadAll()
    } catch (e) { message.error(e.response?.data?.message || "Erreur") }
    setSaving(false)
  }

  // Grouper fiches par mission — UNE SEULE ligne par commerçant (la principale avec numConvocation)
  const fichesByMission = fiches.reduce((acc, f) => {
    const ref = f.ordreMission?.reference || "Sans mission"
    if (!acc[ref]) acc[ref] = { mission: f.ordreMission, fiches: [] }
    // Garder 1 fiche par commerçant — préférer celle avec numConvocation
    const existing = acc[ref].fiches.findIndex(x => x.commercantId === f.commercantId)
    if (existing === -1) {
      acc[ref].fiches.push(f)
    } else if (f.numConvocation && !acc[ref].fiches[existing].numConvocation) {
      acc[ref].fiches[existing] = f // remplacer par celle avec numConvocation
    }
    return acc
  }, {})

  const NATURE_INFRACTION_OPTIONS = [
    "Défaut d'affichage des prix", "Prix excessif", "Facture non conforme",
    "RC absent ou périmé", "Pratique commerciale trompeuse", "Qualité non conforme",
    "Hygiène insuffisante", "Concurrence déloyale", "Autre infraction"
  ]

  const openViewFiche = (group) => {
    const allAgents = group.fiches[0]?.ordreMission?.missionAgents?.map(ma => ({
      prenom: ma.agent?.utilisateur?.prenom,
      nom: ma.agent?.utilisateur?.nom,
      matricule: ma.agent?.matricule
    })) || []
    setViewFiche({
      ...group.fiches[0],
      lignes: group.fiches.map(f => ({
        nomCommercial: f.commercant?.nomCommercial,
        nomGerant: f.commercant?.nomGerant,
        numRegistreCommerce: f.commercant?.numRegistreCommerce,
        typeActivite: f.commercant?.typeActivite,
        typeActiviteLabel: TYPE_ACTIVITE[f.commercant?.typeActivite] || f.commercant?.typeActivite,
        adresse: f.commercant?.adresse,
        localisationCommerciale: f.localisationCommerciale || f.commercant?.adresse,
        natureControle: f.natureControle,
        natureControleLabel: NATURE_CONTROLE[f.natureControle] || f.natureControle,
        natureInfraction: f.natureInfraction,
        resultat: f.resultat,
        observations: f.observations,
        violations: f.violations
      })),
      agentsParticipants: allAgents,
      numConvocation: group.fiches.find(f => f.numConvocation)?.numConvocation
    })
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 22 }}>📋</span>
          <h1>Fiches d'activité journalière</h1>
          <Tag color="blue">{Object.keys(fichesByMission).length} mission(s)</Tag>
        </div>
        {canCreate && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal(true)}
            style={{ background: "linear-gradient(135deg,#1a3c6e,#2e75b6)", border: "none", fontWeight: 600 }}>
            Remplir une fiche
          </Button>
        )}
      </div>

      {!canCreate && (
        <Alert style={{ marginBottom: 12, borderRadius: 8 }} type="info" showIcon
          message="Mode consultation — Seuls les agents participants à une mission peuvent remplir une fiche." />
      )}

      {/* ── AFFICHAGE PAR MISSION ── */}
      {Object.entries(fichesByMission).length > 0 ? (
        Object.entries(fichesByMission).map(([ref, group]) => {
          const agents = group.fiches[0]?.ordreMission?.missionAgents?.map(ma => ma.agent) || []
          return (
            <div key={ref} className="stat-card" style={{ marginBottom: 16 }}>
              {/* Header mission */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, padding: "10px 14px", background: "linear-gradient(135deg,#1a3c6e,#2e75b6)", borderRadius: 8 }}>
                <div>
                  <div style={{ fontWeight: 800, color: "#fff", fontSize: 14 }}>{ref}</div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", marginTop: 2 }}>
                    {group.mission?.brigade?.nom && `🏢 ${group.mission.brigade.nom}`}
                    {group.mission?.zone?.nom && ` — 📍 ${group.mission.zone.nom}`}
                  </div>
                  {/* Agents de la mission */}
                  <div style={{ display: "flex", gap: 4, marginTop: 5, flexWrap: "wrap" }}>
                    {agents.map((a, i) => (
                      <Tag key={i} style={{ background: "rgba(255,255,255,0.2)", color: "#fff", border: "none", fontSize: 10, margin: 0 }}>
                        👤 {a?.utilisateur?.prenom} {a?.utilisateur?.nom}
                      </Tag>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Tag style={{ background: "rgba(255,255,255,0.2)", color: "#fff", border: "none", fontWeight: 600 }}>
                    {group.fiches.length} établissement(s)
                  </Tag>
                  <Button size="small" icon={<FilePdfOutlined />}
                    style={{ background: "rgba(255,255,255,0.15)", color: "#fff", border: "1px solid rgba(255,255,255,0.4)", fontWeight: 600 }}
                    onClick={() => openViewFiche(group)}>
                    Fiche officielle
                  </Button>
                </div>
              </div>

              {/* Tableau */}
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
                  <thead>
                    <tr style={{ background: "#f0f4f8" }}>
                      {["N°", "N° Conv.", "Agent Économique", "N° RC", "Activité", "Adresse commerciale", "Nature contrôle", "Nature infraction", "Résultat", ""].map(h => (
                        <th key={h} style={{ padding: "7px 10px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "#1a3c6e", borderBottom: "2px solid #2e75b6", whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {group.fiches.map((f, i) => (
                      <tr key={f.id} style={{ borderBottom: "1px solid #f3f4f6", background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                        <td style={{ padding: "7px 10px", fontSize: 11, fontWeight: 700, color: "#9ca3af" }}>{i + 1}</td>
                        <td style={{ padding: "7px 10px" }}>
                          {f.numConvocation
                            ? <code style={{ background: "#e3f2fd", color: "#1a3c6e", padding: "2px 6px", borderRadius: 4, fontWeight: 700 }}>
                              N°{String(f.numConvocation).padStart(4, "0")}
                            </code>
                            : <span style={{ color: "#ccc", fontSize: 10 }}>—</span>}
                        </td>
                        <td style={{ padding: "7px 10px" }}>
                          <b style={{ color: "#1a3c6e", fontSize: 12 }}>{f.commercant?.nomCommercial || "—"}</b>
                          <div style={{ fontSize: 10, color: "#9ca3af" }}>{f.commercant?.nomGerant || ""}</div>
                        </td>
                        <td style={{ padding: "7px 10px", fontSize: 10, color: "#6b7280" }}>{f.commercant?.numRegistreCommerce || "—"}</td>
                        <td style={{ padding: "7px 10px", fontSize: 10 }}>{TYPE_ACTIVITE[f.commercant?.typeActivite] || "—"}</td>
                        <td style={{ padding: "7px 10px", fontSize: 10, color: "#6b7280", maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {f.localisationCommerciale || f.commercant?.adresse || "—"}
                        </td>
                        <td style={{ padding: "7px 10px", fontSize: 10 }}>{NATURE_CONTROLE[f.natureControle] || f.natureControle}</td>
                        <td style={{ padding: "7px 10px", fontSize: 10, color: f.natureInfraction ? "#c62828" : "#9ca3af", fontStyle: f.natureInfraction ? "normal" : "italic" }}>
                          {f.natureInfraction || "Aucune"}
                        </td>
                        <td style={{ padding: "7px 10px" }}>
                          <Tag color={{ CONFORME: "green", NON_CONFORME: "red", AVERTISSEMENT: "orange" }[f.resultat]} style={{ fontSize: 10 }}>
                            {f.resultat === "CONFORME" ? "✓ Conforme" : f.resultat === "NON_CONFORME" ? "✗ Non conforme" : "⚠ Avertissement"}
                          </Tag>
                        </td>
                        <td style={{ padding: "4px 6px" }}>
                          {canEditFiche(f) && (
                            <Button size="small" icon={<EditOutlined />} type="primary" ghost
                              style={{ fontSize: 10 }} onClick={() => openEdit(f)}>
                              Modifier
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Stats */}
              <div style={{ display: "flex", gap: 10, marginTop: 10, paddingTop: 10, borderTop: "1px solid #f3f4f6" }}>
                <Tag color="blue">{group.fiches.length} contrôle(s)</Tag>
                <Tag color="green">{group.fiches.filter(f => f.resultat === "CONFORME").length} conforme(s)</Tag>
                <Tag color="red">{group.fiches.filter(f => f.resultat === "NON_CONFORME").length} non conforme(s)</Tag>
                <Tag color="orange">{group.fiches.filter(f => f.natureInfraction).length} infraction(s)</Tag>
              </div>
            </div>
          )
        })
      ) : (
        !loading && <div className="stat-card" style={{ textAlign: "center", padding: 48, color: "#9ca3af" }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>📋</div>
          <div style={{ fontWeight: 600 }}>Aucune fiche</div>
          {canCreate && <div style={{ fontSize: 12, marginTop: 4 }}>Cliquez sur "Remplir une fiche" pour commencer</div>}
        </div>
      )}

      {/* ═══ MODAL SAISIE ═══ */}
      {canCreate && (
        <Modal open={modal}
          title={<span style={{ fontWeight: 700, color: "#1a3c6e", fontSize: 15 }}>📋 Fiche d&apos;activité journalière de contrôle</span>}
          onOk={handleSave} onCancel={resetForm}
          okText="Enregistrer pour toute l'équipe" cancelText="Annuler"
          width={1100} confirmLoading={saving}
          okButtonProps={{ style: { background: "linear-gradient(135deg,#1a3c6e,#2e75b6)", border: "none", fontWeight: 600 } }}>

          {/* ÉTAPE 1 — Mission */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: "2px solid #e3f2fd" }}>
              <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#1a3c6e", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12, flexShrink: 0 }}>1</div>
              <span style={{ fontWeight: 700, fontSize: 13, color: "#1a3c6e" }}>Sélectionner l&apos;ordre de mission</span>
            </div>
            {mesMissions.length === 0 ? (
              <Alert type="warning" showIcon message="Aucune mission en cours ne vous est assignée." style={{ borderRadius: 8 }} />
            ) : (
              <Row gutter={[8, 8]}>
                {mesMissions.map(m => (
                  <Col xs={24} sm={12} lg={8} key={m.id}>
                    <div onClick={() => setMissionSelectee(m)}
                      style={{
                        padding: "10px 12px", border: `2px solid ${missionSelectee?.id === m.id ? "#1a3c6e" : "#e5e7eb"}`, borderRadius: 10, cursor: "pointer",
                        background: missionSelectee?.id === m.id ? "#e8f0fe" : "#fff", transition: "all 0.15s"
                      }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <b style={{ color: "#1a3c6e", fontSize: 13 }}>{m.reference}</b>
                        {missionSelectee?.id === m.id && <Tag color="blue" style={{ fontSize: 10 }}>✓ Sélectionnée</Tag>}
                      </div>
                      <div style={{ fontSize: 11, color: "#6b7280", marginTop: 3 }}>🏢 {m.brigade?.nom} — 📍 {m.zone?.nom}</div>
                      <div style={{ fontSize: 11, color: "#6b7280" }}>📅 {dayjs(m.dateMission).format("DD/MM/YYYY")} — 🎯 {m.objectif}</div>
                      {/* Agents de la mission */}
                      <div style={{ marginTop: 5, padding: "4px 6px", background: "#f0f4f8", borderRadius: 6 }}>
                        <div style={{ fontSize: 9, color: "#888", marginBottom: 3 }}>Équipe :</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                          {m.missionAgents?.map(ma => (
                            <Tag key={ma.agent?.id} style={{ fontSize: 9, padding: "1px 5px", margin: 0, background: "#1a3c6e18", color: "#1a3c6e", border: "none" }}>
                              👤 {ma.agent?.utilisateur?.prenom} {ma.agent?.utilisateur?.nom}
                            </Tag>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            )}
          </div>

          {/* ÉTAPE 2 — Tableau */}
          {missionSelectee && (
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: "2px solid #e3f2fd" }}>
                <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#1a3c6e", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12, flexShrink: 0 }}>2</div>
                <span style={{ fontWeight: 700, fontSize: 13, color: "#1a3c6e" }}>
                  Agents économiques contrôlés — <b style={{ color: "#2e75b6" }}>{missionSelectee.reference}</b>
                </span>
                <Tag color="green" style={{ marginLeft: "auto" }}>
                  Activité enregistrée pour {missionSelectee.missionAgents?.length || 1} agent(s)
                </Tag>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 950 }}>
                  <thead>
                    <tr style={{ background: "#1a3c6e" }}>
                      {["N°", "Agent Économique *", "N° RC", "Activité", "Adresse commerciale", "Nature du contrôle *", "Nature de l'infraction", "Résultat *", ""].map((h, i) => (
                        <th key={i} style={{ padding: "8px 8px", color: "#fff", fontWeight: 700, fontSize: 10, textAlign: "left", border: "1px solid #2e75b6", whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((lg, i) => (
                      <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                        <td style={{ padding: "5px 6px", textAlign: "center", fontSize: 11, fontWeight: 700, color: "#9ca3af", border: "1px solid #e5e7eb", width: 28 }}>{i + 1}</td>
                        <td style={{ padding: "3px 5px", border: "1px solid #e5e7eb", minWidth: 170 }}>
                          <Select showSearch size="small" style={{ width: "100%" }}
                            value={lg.commercantId || undefined}
                            onChange={v => onSelectCommercant(i, v)}
                            options={commercants.map(c => ({ value: c.id, label: c.nomCommercial }))}
                            filterOption={(inp, opt) => opt.label.toLowerCase().includes(inp.toLowerCase())}
                            placeholder="Nom commercial..." />
                          {lg.commercantId && (() => {
                            const c = commercants.find(x => x.id === lg.commercantId)
                            return c ? <div style={{ fontSize: 9, color: "#888", paddingLeft: 2, marginTop: 1 }}>{c.nomGerant} — RC: {c.numRegistreCommerce || "—"}</div> : null
                          })()}
                        </td>
                        <td style={{ padding: "5px 6px", border: "1px solid #e5e7eb", fontSize: 10, color: "#6b7280", minWidth: 80 }}>
                          {commercants.find(x => x.id === lg.commercantId)?.numRegistreCommerce || "—"}
                        </td>
                        <td style={{ padding: "5px 6px", border: "1px solid #e5e7eb", fontSize: 10, color: "#6b7280", minWidth: 80 }}>
                          {TYPE_ACTIVITE[commercants.find(x => x.id === lg.commercantId)?.typeActivite] || "—"}
                        </td>
                        <td style={{ padding: "3px 5px", border: "1px solid #e5e7eb", minWidth: 130 }}>
                          <Input size="small" value={lg.localisationCommerciale}
                            onChange={e => updateLigne(i, "localisationCommerciale", e.target.value)}
                            placeholder="Adresse / localisation..." />
                        </td>
                        <td style={{ padding: "3px 5px", border: "1px solid #e5e7eb", minWidth: 130 }}>
                          <Select size="small" style={{ width: "100%" }} value={lg.natureControle}
                            onChange={v => updateLigne(i, "natureControle", v)}
                            options={Object.entries(NATURE_CONTROLE).map(([k, v]) => ({ value: k, label: v }))} />
                        </td>
                        <td style={{ padding: "3px 5px", border: "1px solid #e5e7eb", minWidth: 150 }}>
                          <Select size="small" style={{ width: "100%" }} value={lg.natureInfraction || undefined}
                            onChange={v => updateLigne(i, "natureInfraction", v)}
                            allowClear placeholder="Si infraction..."
                            options={NATURE_INFRACTION_OPTIONS.map(v => ({ value: v, label: v }))} />
                        </td>
                        <td style={{ padding: "3px 5px", border: "1px solid #e5e7eb", minWidth: 120 }}>
                          <Select size="small" style={{ width: "100%" }} value={lg.resultat}
                            onChange={v => updateLigne(i, "resultat", v)}
                            options={[
                              { value: "CONFORME", label: "✓ Conforme" },
                              { value: "NON_CONFORME", label: "✗ Non conforme" },
                              { value: "AVERTISSEMENT", label: "⚠ Avertissement" }
                            ]} />
                        </td>
                        <td style={{ padding: "3px 5px", border: "1px solid #e5e7eb", width: 32, textAlign: "center" }}>
                          {lignes.length > 1 && <Button size="small" danger type="text" onClick={() => removeLigne(i)} style={{ padding: "0 4px" }}>✕</Button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center" }}>
                <Button size="small" icon={<PlusOutlined />} onClick={addLigne}
                  style={{ borderStyle: "dashed", color: "#2e75b6", borderColor: "#2e75b6" }}>
                  Ajouter un agent économique
                </Button>
                <span style={{ fontSize: 11, color: "#9ca3af" }}>
                  {lignes.filter(l => l.commercantId).length}/{lignes.length} rempli(s)
                </span>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* ═══ MODAL MODIFICATION ═══ */}
      <Modal open={editModal.open}
        title={<span style={{ fontWeight: 700, color: "#1a3c6e" }}>✏️ Modifier — {editModal.fiche?.commercant?.nomCommercial}</span>}
        onOk={handleEdit} onCancel={() => setEditModal({ open: false, fiche: null })}
        okText="Enregistrer les modifications" cancelText="Annuler"
        confirmLoading={saving} width={560}>
        <div style={{ marginTop: 12 }}>
          <Alert type="info" showIcon style={{ marginBottom: 12, borderRadius: 8 }}
            message="La modification sera appliquée pour tous les agents de la mission." />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Nature du contrôle</div>
              <Select style={{ width: "100%" }} value={editForm.natureControle}
                onChange={v => setEditForm(p => ({ ...p, natureControle: v }))}
                options={Object.entries(NATURE_CONTROLE).map(([k, v]) => ({ value: k, label: v }))} />
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Résultat</div>
              <Select style={{ width: "100%" }} value={editForm.resultat}
                onChange={v => setEditForm(p => ({ ...p, resultat: v }))}
                options={[
                  { value: "CONFORME", label: "✓ Conforme" },
                  { value: "NON_CONFORME", label: "✗ Non conforme" },
                  { value: "AVERTISSEMENT", label: "⚠ Avertissement" }
                ]} />
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Adresse commerciale</div>
              <Input value={editForm.localisationCommerciale}
                onChange={e => setEditForm(p => ({ ...p, localisationCommerciale: e.target.value }))}
                placeholder="Adresse..." />
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Nature de l&apos;infraction</div>
              <Select style={{ width: "100%" }} value={editForm.natureInfraction || undefined}
                onChange={v => setEditForm(p => ({ ...p, natureInfraction: v }))}
                allowClear placeholder="Si infraction..."
                options={NATURE_INFRACTION_OPTIONS.map(v => ({ value: v, label: v }))} />
            </div>
            <div style={{ gridColumn: "1/-1" }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Observations</div>
              <Input.TextArea rows={2} value={editForm.observations}
                onChange={e => setEditForm(p => ({ ...p, observations: e.target.value }))}
                placeholder="Observations éventuelles..." />
            </div>
          </div>
        </div>
      </Modal>

      {/* ═══ MODAL FICHE OFFICIELLE ═══ */}
      <Modal open={!!viewFiche} onCancel={() => setViewFiche(null)} footer={[
        <Button key="pdf" type="primary" icon={<FilePdfOutlined />}
          onClick={() => generateFicheActivitePDF(viewFiche)}
          style={{ background: "#c62828", border: "none", fontWeight: 600 }}>
          Imprimer / PDF
        </Button>,
        <Button key="close" onClick={() => setViewFiche(null)}>Fermer</Button>
      ]} width={960} title={<span style={{ fontWeight: 700, color: "#1a3c6e" }}>📄 Fiche d&apos;activité officielle</span>}>
        {viewFiche && <FicheOfficielle fiche={viewFiche} />}
      </Modal>
    </div>
  )
}

// ══ RECOMMANDATIONS ════════════════════════════
export function RecommandationsPage() {
  const [recs, setRecs] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const load = () => { setLoading(true); recommandationAPI.getAll().then(r => setRecs(r.data.data || [])).catch(() => { }).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [])
  const SEASONAL_TIP = () => { const m = new Date().getMonth() + 1; if (m === 3 || m === 4) return { title: 'Ramadan', tips: ['Boucherie', 'Pâtisserie', 'Fruits & Légumes', 'Épicerie'], color: '#e65100' }; if (m === 9) return { title: 'Rentrée scolaire', tips: ['Papeterie', 'Fournitures scolaires'], color: '#1a3c6e' }; if (m === 7 || m === 8) return { title: 'Été', tips: ['Boissons', 'Glaces', 'Restaurants'], color: '#2e7d32' }; return null }
  const tip = SEASONAL_TIP()
  const cols = [
    { title: 'Zone', key: 'zone', render: r => <b style={{ color: '#1a3c6e' }}>{r.zone?.nom || '—'}</b> },
    { title: 'Quartier', key: 'quartier', render: r => r.zone?.quartier || '—' },
    { title: 'Activité ciblée', dataIndex: 'typeActivite', render: v => v ? <Tag color="blue">{TYPE_ACTIVITE[v] || v}</Tag> : 'Générale' },
    {
      title: 'Score de priorité', dataIndex: 'scorePriorite', render: v => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 80, height: 8, background: '#f0f0f0', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: `${v}%`, height: '100%', background: v >= 70 ? '#c62828' : v >= 40 ? '#e65100' : '#2e7d32', borderRadius: 4 }} />
          </div>
          <span style={{ fontWeight: 700, color: v >= 70 ? '#c62828' : v >= 40 ? '#e65100' : '#2e7d32' }}>{v}%</span>
        </div>
      )
    },
    { title: 'Motif', dataIndex: 'raison', ellipsis: true },
    { title: 'Date', dataIndex: 'dateGeneration', render: v => dayjs(v).format('DD/MM/YYYY') },
    {
      title: 'Action', key: 'action', render: (_, r) => (
        <Button size="small" type="primary" icon={<CheckOutlined />}
          onClick={() => recommandationAPI.traiter(r.id).then(() => { message.success('Traitée'); load() }).catch(() => message.error('Erreur'))}
          style={{ background: '#2e7d32', border: 'none' }}>Traiter</Button>
      )
    }
  ]
  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BulbOutlined style={{ fontSize: 22, color: '#e65100' }} /><h1>Recommandations intelligentes</h1>
        </div>
        <Button type="primary" icon={<ReloadOutlined />} loading={generating}
          onClick={() => { setGenerating(true); recommandationAPI.generer().then(() => { message.success('Générées'); load() }).catch(() => message.error('Erreur')).finally(() => setGenerating(false)) }}
          style={{ background: 'linear-gradient(135deg,#e65100,#ff7043)', border: 'none', fontWeight: 600 }}>
          Générer des recommandations
        </Button>
      </div>
      {tip && <Alert style={{ marginBottom: 16, borderRadius: 10 }} type="warning"
        message={<b>Recommandations — Période : {tip.title}</b>}
        description={<div>Priorité : {tip.tips.map(t => <Tag key={t} color="orange" style={{ margin: 2 }}>{t}</Tag>)}</div>} showIcon />}
      <div className="stat-card">
        <Table dataSource={recs} columns={cols} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucune recommandation — Cliquez sur "Générer"' }} pagination={{ pageSize: 10 }} />
      </div>
    </div>
  )
}

// ══ PLANS DE CONTROLE ══════════════════════════
export function PlansControlePage() {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [genModal, setGenModal] = useState(false)
  const [genForm] = Form.useForm()
  const [generating, setGenerating] = useState(false)
  const load = () => { setLoading(true); planControleAPI.getAll().then(r => setPlans(r.data.data || [])).catch(() => { }).finally(() => setLoading(false)) }
  useEffect(() => { load() }, [])
  const handleGen = async () => {
    try {
      const vals = await genForm.validateFields()
      setGenerating(true)
      await planControleAPI.generer({ semaineDebut: vals.semaine[0].toISOString(), semaineFin: vals.semaine[1].toISOString() })
      message.success('Plan généré'); setGenModal(false); genForm.resetFields(); load()
    } catch (e) { if (e.errorFields) return; message.error('Erreur') } finally { setGenerating(false) }
  }
  const cols = [
    { title: 'Brigade', key: 'brigade', render: r => <b style={{ color: '#1a3c6e' }}>{r.brigade?.nom || '—'}</b> },
    { title: 'Zone', key: 'zone', render: r => r.zone?.nom || '—' },
    { title: 'Du', dataIndex: 'semaineDebut', render: v => dayjs(v).format('DD/MM/YYYY') },
    { title: 'Au', dataIndex: 'semaineFin', render: v => dayjs(v).format('DD/MM/YYYY') },
    { title: 'Période', dataIndex: 'periodeSensible', render: v => <Tag>{PERIODE_SENSIBLE[v] || v}</Tag> },
    { title: 'Activité ciblée', dataIndex: 'typeActiviteCible', render: v => v ? TYPE_ACTIVITE[v] || v : '—' },
    { title: 'Source', dataIndex: 'autoGenere', render: v => <span className={`badge badge-${v ? 'info' : 'gray'}`}>{v ? 'Automatique' : 'Manuel'}</span> },
  ]
  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CalendarOutlined style={{ fontSize: 22, color: '#1a3c6e' }} /><h1>Plans de contrôle hebdomadaires</h1>
        </div>
        <Space>
          <PDFButton label="Exporter PDF" onClick={() => generatePlanControlePDF(plans, 'Plan de contrôle')} />
          <Button type="primary" icon={<ReloadOutlined />} onClick={() => setGenModal(true)}
            style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
            Générer un plan automatique
          </Button>
        </Space>
      </div>
      <div className="stat-card">
        <Table dataSource={plans} columns={cols} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucun plan' }} pagination={{ pageSize: 12 }} />
      </div>
      <Modal open={genModal} title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>Générer un plan de contrôle</span>}
        onOk={handleGen} onCancel={() => setGenModal(false)} okText="Générer" cancelText="Annuler" confirmLoading={generating}>
        <Form form={genForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="semaine" label="Semaine cible" rules={[{ required: true }]}>
            <DatePicker.RangePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

// ── PV Officiel Preview Component ──
function PVPreview({ pv, violation }) {
  const missionAgents = violation?.ficheActivite?.ordreMission?.missionAgents || []
  const agentsNoms = missionAgents.map(ma => `${ma.agent?.utilisateur?.prenom} ${ma.agent?.utilisateur?.nom} (Matricule: ${ma.agent?.matricule || '—'})`).join(', ') || "Les agents de contrôle"
  
  const CELL = { border: '1px solid #bdc3c7', padding: '6px 8px', fontSize: 11, verticalAlign: 'middle' }
  const LBL = { ...CELL, background: '#f8fafc', fontWeight: 700, width: '180px', color: '#64748b' }

  return (
    <div style={{ background: '#fff', padding: '30px 40px', fontFamily: 'Arial,sans-serif', fontSize: 11, color: '#000', direction: 'ltr', boxShadow: '0 0 20px rgba(0,0,0,0.1)', maxWidth: '800px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ background: '#1a3c6e', color: '#fff', padding: '15px', textAlign: 'center', borderRadius: '4px 4px 0 0' }}>
         <div style={{ fontSize: 10, fontWeight: 700 }}>République Algérienne Démocratique et Populaire</div>
         <div style={{ fontSize: 9, marginTop: 4 }}>Ministère du Commerce Intérieur et de la Régulation du Marché National</div>
         <div style={{ fontSize: 10, fontWeight: 700, marginTop: 4 }}>Direction du Commerce — Wilaya de Guelma</div>
         <div style={{ fontSize: 9, marginTop: 2 }}>Service de Contrôle des Pratiques Commerciales et des Pratiques Anticoncurrentielles</div>
      </div>
      
      <div style={{ background: '#2e75b6', color: '#fff', padding: '10px', textAlign: 'center', fontWeight: 800, fontSize: 14, margin: '10px 0' }}>
        PROCÈS-VERBAL DE CONSTATATION D&apos;INFRACTION
        <div style={{ fontSize: 10, fontWeight: 400 }}>Aux Pratiques Commerciales — N° {pv.numeroPv || 'EN ATTENTE'}</div>
      </div>

      <div style={{ fontSize: 9, fontStyle: 'italic', color: '#666', marginBottom: 15 }}>
        <p style={{ margin: '2px 0' }}>Vu la Loi n° 04-02 du 23 juin 2004 fixant les règles applicables aux pratiques commerciales, modifiée et complétée.</p>
        <p style={{ margin: '2px 0' }}>Vu la Loi n° 04-08 du 14 août 2004 relative aux conditions d&apos;exercice des activités commerciales, modifiée et complétée.</p>
      </div>

      <p style={{ lineHeight: '1.6', marginBottom: 15 }}>
        L&apos;an deux mille <b>{new Date().getFullYear()}</b>, le <b>{dayjs(pv.dateEtablissement).format('DD/MM/YYYY')}</b> à <b>{dayjs(pv.dateEtablissement).format('HH:mm')}</b>.<br/>
        Nous, soussignés, <b>{agentsNoms}</b>, agissant en qualité d&apos;agents de contrôle habilités et assermentés relevant de la Direction du Commerce de la Wilaya de Guelma, porteurs de nos cartes professionnelles respectives :
      </p>

      <div style={{ fontWeight: 800, color: '#1a3c6e', marginBottom: 8, borderBottom: '2px solid #1a3c6e', paddingBottom: 2 }}>
        AVONS CONSTATÉ À L&apos;ENCONTRE DE :
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 20 }}>
        <tbody>
          <tr>
            <td style={LBL}>Nom / Raison sociale</td>
            <td style={CELL}><b>{violation?.commercant?.nomCommercial || violation?.commercant?.nomGerant || '—'}</b></td>
          </tr>
          <tr>
            <td style={LBL}>Né(e) le / à</td>
            <td style={CELL}>{pv.anneeNaissance || '—'} à {pv.lieuNaissance || '—'}</td>
          </tr>
          <tr>
            <td style={LBL}>Fils / Fille de</td>
            <td style={CELL}>{pv.nomPere || '—'} et de {pv.nomMere || '—'}</td>
          </tr>
          <tr>
            <td style={LBL}>Domicilié(e) à</td>
            <td style={CELL}>{pv.adresseDomicile || '—'}</td>
          </tr>
          <tr>
            <td style={LBL}>Activités exercées</td>
            <td style={CELL}>{pv.activites || '—'}</td>
          </tr>
          <tr>
            <td style={LBL}>N° Registre Commerce</td>
            <td style={CELL}>{violation?.commercant?.numRegistreCommerce || '—'} {pv.dateRegistreCommerce ? `(du ${dayjs(pv.dateRegistreCommerce).format('DD/MM/YYYY')})` : ''}</td>
          </tr>
        </tbody>
      </table>

      <div style={{ fontWeight: 800, color: '#1a3c6e', marginBottom: 8, borderBottom: '2px solid #1a3c6e', paddingBottom: 2 }}>
        FAITS ET DÉCLARATIONS :
      </div>

      <div style={{ border: '1px solid #bdc3c7', padding: '15px', minHeight: '120px', whiteSpace: 'pre-wrap', marginBottom: 20, background: '#fff', fontSize: 10 }}>
        {pv.contenu || '—'}
      </div>

      <p style={{ fontStyle: 'italic', marginBottom: 30 }}>
        En foi de quoi, nous avons clos ce procès-verbal qui sera transmis aux autorités compétentes pour suites à donner conformément à la loi.
      </p>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20 }}>
        <div style={{ flex: 1, border: '1px solid #bdc3c7', padding: '10px', textAlign: 'center', display: 'flex', flexDirection: 'column', height: '100px' }}>
          <div style={{ fontWeight: 700, fontSize: 9 }}>L&apos;agent / Les agents</div>
          <div style={{ flex: 1 }} />
          <div style={{ borderTop: '1px solid #eee' }} />
        </div>
        <div style={{ flex: 1, border: '1px solid #bdc3c7', padding: '10px', textAlign: 'center', display: 'flex', flexDirection: 'column', height: '100px' }}>
          <div style={{ fontWeight: 700, fontSize: 9 }}>Le Contrevenant</div>
          <div style={{ fontSize: 8, color: '#888' }}>(Lu et approuvé)</div>
          <div style={{ flex: 1 }} />
          <div style={{ borderTop: '1px solid #eee' }} />
        </div>
        <div style={{ flex: 1, border: '1px solid #bdc3c7', padding: '10px', textAlign: 'center', display: 'flex', flexDirection: 'column', height: '100px' }}>
          <div style={{ fontWeight: 700, fontSize: 9 }}>Chef de Service</div>
          <div style={{ fontSize: 8, color: '#888' }}>(Visa)</div>
          <div style={{ flex: 1 }} />
          <div style={{ borderTop: '1px solid #eee' }} />
        </div>
      </div>
    </div>
  )
}

// ══ STATISTIQUES ═══════════════════════════════
export function StatistiquesPage() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => { statistiqueAPI.dashboard().then(r => setStats(r.data.data)).catch(() => setStats({ totalMissions: 24, missionsAujourdhui: 3, totalViolations: 47, totalCommerçants: 312, totalAgents: 18, agentsDisponibles: 14 })).finally(() => setLoading(false)) }, [])
  const monthlyData = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'].map(name => ({ name, missions: Math.floor(Math.random() * 20 + 5), violations: Math.floor(Math.random() * 15 + 2) }))
  const pieData = [{ name: 'Prix non affiché', value: 18 }, { name: 'Facture absente', value: 12 }, { name: 'Prix excessif', value: 9 }, { name: 'RC absent', value: 7 }, { name: 'Autre', value: 5 }]
  const COLORS = ['#1a3c6e', '#2e75b6', '#e65100', '#2e7d32', '#c62828']
  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 100 }}><Spin size="large" /></div>
  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BarChartOutlined style={{ fontSize: 22, color: '#1a3c6e' }} /><h1>Statistiques & Rapports</h1>
        </div>
      </div>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {[{ title: 'Total des missions', value: stats?.totalMissions, color: '#1a3c6e' }, { title: "Missions aujourd'hui", value: stats?.missionsAujourdhui, color: '#e65100' }, { title: 'Total des violations', value: stats?.totalViolations, color: '#c62828' }, { title: 'Commerçants enregistrés', value: stats?.totalCommerçants, color: '#2e7d32' }, { title: 'Agents disponibles', value: stats?.agentsDisponibles, color: '#2e75b6' }].map((s, i) => (
          <Col xs={12} sm={8} md={6} lg={4} key={i}>
            <div className="stat-card" style={{ textAlign: 'center', padding: '16px 8px' }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: s.color }}>{s.value || 0}</div>
              <div style={{ fontSize: 11, color: '#6b7280', marginTop: 4 }}>{s.title}</div>
            </div>
          </Col>
        ))}
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <div className="stat-card">
            <h3 style={{ margin: '0 0 16px', color: '#1a3c6e', fontWeight: 700 }}>Missions & violations mensuelles</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><RTooltip />
                <Bar dataKey="missions" name="Missions" fill="#2e75b6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="violations" name="Violations" fill="#c62828" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Col>
        <Col xs={24} lg={8}>
          <div className="stat-card">
            <h3 style={{ margin: '0 0 16px', color: '#1a3c6e', fontWeight: 700 }}>Types de violations</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart><Pie data={pieData} dataKey="value" cx="50%" cy="50%" outerRadius={80} label={({ percent }) => `${Math.round(percent * 100)}%`}>
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie><RTooltip /></PieChart>
            </ResponsiveContainer>
            <div style={{ marginTop: 8 }}>
              {pieData.map((d, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: COLORS[i], flexShrink: 0 }} />
                  <span style={{ fontSize: 12, flex: 1, color: '#374151' }}>{d.name}</span>
                  <span style={{ fontWeight: 700, color: COLORS[i], fontSize: 12 }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Col>
      </Row>
    </div>
  )
}

// ══ JOURNAL DES ACTIVITÉS (Traçabilité) ════════
export function JournalPage() {
  const [events, setEvents] = useState([])
  const [agentsPerf, setAgentsPerf] = useState([])
  const [brigadesToday, setBrigadesToday] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('journal')

  useEffect(() => { loadAll() }, [])
  const loadAll = async () => {
    setLoading(true)
    try {
      const [jRes, aRes, bRes] = await Promise.all([journalAPI.getAll(), journalAPI.agentsPerf(), journalAPI.brigadesToday()])
      setEvents(jRes.data.data || [])
      setAgentsPerf(aRes.data.data || [])
      setBrigadesToday(bRes.data.data || [])
    } catch (e) { message.error('Erreur de chargement du journal') }
    setLoading(false)
  }

  const TYPE_ICONS = {
    FICHE_ACTIVITE: <span style={{ fontSize: 16 }}>📋</span>,
    VIOLATION: <WarningOutlined style={{ color: '#c62828', fontSize: 16 }} />,
    PV: <FileTextOutlined style={{ color: '#e65100', fontSize: 16 }} />,
    ORDRE_MISSION: <CalendarOutlined style={{ color: '#1a3c6e', fontSize: 16 }} />
  }
  const TYPE_COLORS = { FICHE_ACTIVITE: '#2e7d32', VIOLATION: '#c62828', PV: '#e65100', ORDRE_MISSION: '#1a3c6e' }
  const TYPE_LABELS = { FICHE_ACTIVITE: "Fiche d'activité", VIOLATION: 'Violation', PV: 'PV de constatation', ORDRE_MISSION: 'Ordre de mission' }

  const eventCols = [
    { title: '', dataIndex: 'type', width: 40, render: v => TYPE_ICONS[v] },
    {
      title: 'Type', dataIndex: 'type', width: 150, render: v => (
        <Tag style={{ background: TYPE_COLORS[v] + '18', color: TYPE_COLORS[v], border: `1px solid ${TYPE_COLORS[v]}44`, fontWeight: 600, fontSize: 11 }}>{TYPE_LABELS[v]}</Tag>
      )
    },
    {
      title: 'Description', dataIndex: 'description', render: (v, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#1a1a2e' }}>{v}</div>
          <div style={{ fontSize: 11, color: '#9ca3af' }}>{r.detail}</div>
        </div>
      )
    },
    {
      title: 'Utilisateur', dataIndex: 'utilisateur', render: v => v ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 26, height: 26, borderRadius: '50%', background: ROLE_COLORS[v.role] || '#1a3c6e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 10, flexShrink: 0 }}>
            {v.prenom?.[0]}{v.nom?.[0]}
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{v.prenom} {v.nom}</div>
            <div style={{ fontSize: 10, color: '#9ca3af' }}>{ROLE_LABELS[v.role] || v.role}</div>
          </div>
        </div>
      ) : '—'
    },
    { title: 'Date & Heure', dataIndex: 'date', width: 150, render: v => dayjs(v).format('DD/MM/YYYY HH:mm') },
  ]

  const perfCols = [
    {
      title: 'Agent', dataIndex: 'nom', render: (v, r) => (
        <div>
          <div style={{ fontWeight: 700, color: '#1a1a2e' }}>{v}</div>
          <div style={{ fontSize: 11, color: '#9ca3af' }}>{r.brigade}</div>
        </div>
      )
    },
    { title: 'Contrôles', dataIndex: 'nbMissions', render: v => <Tag color="blue">{v}</Tag> },
    { title: 'Violations constatées', dataIndex: 'nbViolations', render: v => <Tag color="red">{v}</Tag> },
    { title: 'Zones visitées', dataIndex: 'nbZones', render: v => <Tag color="green">{v}</Tag> },
  ]

  const sortieAujourdhui = brigadesToday.filter(b => b.sortieAujourdhui).length
  const pasSortie = brigadesToday.filter(b => !b.sortieAujourdhui).length

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <HistoryOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>Journal des activités & Traçabilité</h1>
        </div>
        <Button icon={<ReloadOutlined />} onClick={loadAll}>Actualiser</Button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[
          { key: 'journal', label: '📜 Journal des activités' },
          { key: 'brigades', label: '🚔 Surveillance brigades' },
          { key: 'perf', label: '📊 Performance agents' },
        ].map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            style={{
              padding: '8px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 13,
              background: activeTab === t.key ? '#1a3c6e' : '#f0f4f8', color: activeTab === t.key ? '#fff' : '#374151',
              transition: 'all 0.2s'
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div> : (
        <>
          {activeTab === 'journal' && (
            <div className="stat-card">
              <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', background: TYPE_COLORS[k] + '12', borderRadius: 8 }}>
                    {TYPE_ICONS[k]}
                    <span style={{ fontSize: 12, fontWeight: 600, color: TYPE_COLORS[k] }}>{events.filter(e => e.type === k).length} {v}(s)</span>
                  </div>
                ))}
              </div>
              <Table dataSource={events} columns={eventCols} rowKey="id"
                locale={{ emptyText: 'Aucune activité enregistrée' }} pagination={{ pageSize: 20 }} />
            </div>
          )}

          {activeTab === 'brigades' && (
            <div>
              <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                <Col xs={8}>
                  <div className="stat-card" style={{ textAlign: 'center', padding: '16px 8px' }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: '#2e7d32' }}>{sortieAujourdhui}</div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>Brigades sorties aujourd&apos;hui</div>
                  </div>
                </Col>
                <Col xs={8}>
                  <div className="stat-card" style={{ textAlign: 'center', padding: '16px 8px' }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: '#c62828' }}>{pasSortie}</div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>Brigades non sorties</div>
                  </div>
                </Col>
                <Col xs={8}>
                  <div className="stat-card" style={{ textAlign: 'center', padding: '16px 8px' }}>
                    <div style={{ fontSize: 28, fontWeight: 800, color: '#1a3c6e' }}>{brigadesToday.reduce((s, b) => s + b.nbFiches, 0)}</div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>Contrôles effectués</div>
                  </div>
                </Col>
              </Row>
              <Row gutter={[12, 12]}>
                {brigadesToday.map(b => (
                  <Col xs={24} sm={12} lg={8} key={b.id}>
                    <div className="stat-card" style={{ borderLeft: `4px solid ${b.sortieAujourdhui ? '#2e7d32' : '#c62828'}`, padding: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 15, color: '#1a1a2e' }}>{b.nom}</div>
                          <div style={{ fontSize: 11, color: '#9ca3af' }}>{b.bureau || '—'}</div>
                        </div>
                        <Tag color={b.sortieAujourdhui ? 'success' : 'error'} style={{ fontWeight: 700 }}>
                          {b.sortieAujourdhui ? '✅ Sortie' : '❌ Non sortie'}
                        </Tag>
                      </div>
                      <Row gutter={8}>
                        <Col xs={8} style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 20, fontWeight: 800, color: '#2e75b6' }}>{b.nbAgents}</div>
                          <div style={{ fontSize: 10, color: '#9ca3af' }}>Agents</div>
                        </Col>
                        <Col xs={8} style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 20, fontWeight: 800, color: '#2e7d32' }}>{b.nbFiches}</div>
                          <div style={{ fontSize: 10, color: '#9ca3af' }}>Contrôles</div>
                        </Col>
                        <Col xs={8} style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 20, fontWeight: 800, color: '#c62828' }}>{b.nbViolations}</div>
                          <div style={{ fontSize: 10, color: '#9ca3af' }}>Violations</div>
                        </Col>
                      </Row>
                    </div>
                  </Col>
                ))}
              </Row>
            </div>
          )}

          {activeTab === 'perf' && (
            <div className="stat-card">
              <Table dataSource={agentsPerf} columns={perfCols} rowKey="id"
                locale={{ emptyText: 'Aucune donnée de performance' }} pagination={{ pageSize: 15 }} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ══ UTILISATEURS ═══════════════════════════════
export function UtilisateursPage() {
  const [utilisateurs, setUtilisateurs] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, record: null })
  const [form] = Form.useForm()
  const ROLES = { CHEF_SERVICE: 'Chef de Service', CHEF_BUREAU: 'Chef de Bureau', CHEF_BRIGADE: 'Chef de Brigade', AGENT: 'Agent de Contrôle' }
  const ROLE_CLR = { CHEF_SERVICE: '#1a3c6e', CHEF_BUREAU: '#e65100', CHEF_BRIGADE: '#2e7d32', AGENT: '#6a1b9a' }
  const load = () => { setLoading(true); import('../services/api').then(({ utilisateurAPI }) => utilisateurAPI.getAll().then(r => setUtilisateurs(r.data.data || [])).catch(() => { }).finally(() => setLoading(false))) }
  useEffect(() => { load() }, [])
  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      if (modal.record) { const { utilisateurAPI } = await import('../services/api'); await utilisateurAPI.update(modal.record.id, vals); message.success('Modifié') }
      else { const { utilisateurAPI } = await import('../services/api'); await utilisateurAPI.create(vals); message.success('Créé') }
      setModal({ open: false, record: null }); load()
    } catch (e) { if (e.errorFields) return; message.error(e.response?.data?.message || 'Erreur') }
  }
  const cols = [
    {
      title: 'Utilisateur', key: 'user', render: r => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: ROLE_CLR[r.role], display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>{r.prenom?.[0]}{r.nom?.[0]}</div>
          <div><div style={{ fontWeight: 700 }}>{r.prenom} {r.nom}</div><div style={{ fontSize: 11, color: '#9ca3af' }}>{r.email}</div></div>
        </div>
      )
    },
    { title: 'Rôle', dataIndex: 'role', render: v => <Tag style={{ background: ROLE_CLR[v] + '22', color: ROLE_CLR[v], border: `1px solid ${ROLE_CLR[v]}44`, fontWeight: 600 }}>{ROLES[v] || v}</Tag> },
    { title: 'Téléphone', dataIndex: 'telephone', render: v => v || '—' },
    { title: 'Statut', dataIndex: 'actif', render: v => <span className={`badge badge-${v ? 'success' : 'gray'}`}>{v ? 'Actif' : 'Inactif'}</span> },
    {
      title: 'Actions', key: 'actions', render: (_, r) => (
        <Button size="small" icon={<EditOutlined />} type="primary" ghost
          onClick={() => { form.setFieldsValue({ nom: r.nom, prenom: r.prenom, email: r.email, role: r.role, telephone: r.telephone, actif: r.actif }); setModal({ open: true, record: r }) }} />
      )
    }
  ]
  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ fontSize: 22 }}>⚙️</span><h1>Gestion des Utilisateurs</h1></div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setModal({ open: true, record: null }) }}
          style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>Nouvel utilisateur</Button>
      </div>
      <div className="stat-card">
        <Table dataSource={utilisateurs} columns={cols} rowKey="id" loading={loading} locale={{ emptyText: 'Aucun utilisateur' }} pagination={{ pageSize: 10 }} />
      </div>
      <Modal open={modal.open}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>{modal.record ? "Modifier l'utilisateur" : 'Nouvel utilisateur'}</span>}
        onOk={handleSave} onCancel={() => setModal({ open: false, record: null })}
        okText={modal.record ? 'Enregistrer' : 'Créer'} cancelText="Annuler" width={500}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={12}>
            <Col xs={12}><Form.Item name="prenom" label="Prénom" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col xs={12}><Form.Item name="nom" label="Nom" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col xs={12}><Form.Item name="email" label="E-mail" rules={[{ required: true }, { type: 'email' }]}><Input /></Form.Item></Col>
            <Col xs={12}><Form.Item name="telephone" label="Téléphone"><Input placeholder="0551000000" /></Form.Item></Col>
            <Col xs={12}><Form.Item name="role" label="Rôle" rules={[{ required: true }]}>
              <Select options={Object.entries(ROLES)
                .filter(([k]) => k !== 'CHEF_SERVICE')
                .map(([k, v]) => ({ value: k, label: v }))}
                placeholder="Sélectionner un rôle" />
            </Form.Item></Col>
            {!modal.record && <Col xs={12}><Form.Item name="motDePasse" label="Mot de passe" rules={[{ required: true, min: 8 }]}><Input.Password /></Form.Item></Col>}
          </Row>
        </Form>
      </Modal>
    </div>
  )
}