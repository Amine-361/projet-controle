import React, { useState, useEffect } from 'react'
import { Table, Button, Modal, Form, Input, Select, Space, Popconfirm, message, Tag, Avatar, Row, Col, Card, Descriptions, Badge, Alert } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, TeamOutlined, EyeOutlined, FileTextOutlined, EnvironmentOutlined, UserOutlined } from '@ant-design/icons'
import { brigadeAPI, bureauAPI, utilisateurAPI, zoneAPI } from '../services/api'
import useAuthStore from '../store/authStore'
import dayjs from 'dayjs'

const STATUT_COLOR = { EN_ATTENTE: 'orange', EN_COURS: 'blue', TERMINEE: 'green', ANNULEE: 'red' }
const STATUT_LABEL = { EN_ATTENTE: 'En attente', EN_COURS: 'En cours', TERMINEE: 'Terminée', ANNULEE: 'Annulée' }
const TYPE_MISSION = { ROUTINE: 'Routine', PLAINTE: 'Plainte', ORDRE_MINISTERE: 'Ordre ministériel' }

export default function BrigadesPage() {
  const [brigades, setBrigades] = useState([])
  const [bureaux, setBureaux] = useState([])
  const [zones, setZones] = useState([])
  const [chefsDispo, setChefsDispo] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, record: null })
  const [detailModal, setDetailModal] = useState({ open: false, brigade: null })
  const [form] = Form.useForm()
  const { user } = useAuthStore()
  const isChefBureau = user?.role === 'CHEF_BUREAU'
  const isChefService = user?.role === 'CHEF_SERVICE'

  useEffect(() => { loadAll() }, [isChefService])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [brRes, zRes] = await Promise.all([
        brigadeAPI.getAll(),
        zoneAPI.getAll()
      ])
      setBrigades(brRes.data.data || [])
      setZones(zRes.data.data || [])
      // Bureaux : seulement CHEF_SERVICE a le droit de les charger
      if (isChefService) {
        const bRes = await bureauAPI.getAll()
        setBureaux(bRes.data.data || [])
      }
    } catch (e) { message.error('Erreur de chargement') }
    setLoading(false)
  }

  const openCreate = async () => {
    if (!isChefService) return // CHEF_BUREAU n'a pas le droit
    form.resetFields()
    try {
      const res = await utilisateurAPI.chefsBrigadeDispo()
      setChefsDispo(res.data.data || [])
    } catch (e) { setChefsDispo([]) }
    setModal({ open: true, record: null })
  }

  const openEdit = async (record) => {
    if (!isChefService) return // CHEF_BUREAU n'a pas le droit
    const activeZone = record.affectationsZone?.find(a => a.actif)?.zoneId || null
    form.setFieldsValue({ nom: record.nom, bureauId: record.bureauId, chefId: record.chefId, actif: record.actif, zoneId: activeZone })
    try {
      const res = await utilisateurAPI.chefsBrigadeDispo(record.id)
      const chefs = res.data.data || []
      if (record.chef && !chefs.find(c => c.id === record.chef.id)) chefs.unshift(record.chef)
      setChefsDispo(chefs)
    } catch (e) { setChefsDispo(record.chef ? [record.chef] : []) }
    setModal({ open: true, record })
  }

  const openDetail = async (record) => {
    try {
      const res = await brigadeAPI.getOne(record.id)
      setDetailModal({ open: true, brigade: res.data.data })
    } catch (e) { setDetailModal({ open: true, brigade: record }) }
  }

  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      if (modal.record) { await brigadeAPI.update(modal.record.id, vals); message.success('Brigade modifiée') }
      else { await brigadeAPI.create(vals); message.success('Brigade créée — le chef a été ajouté comme agent automatiquement') }
      setModal({ open: false, record: null }); loadAll()
    } catch (e) { if (e.errorFields) return; message.error(e.response?.data?.message || 'Erreur') }
  }

  const brigadesByBureau = bureaux.map(b => ({ ...b, brigadesList: brigades.filter(br => br.bureauId === b.id) }))

  const columns = [
    { title: 'Nom de la brigade', dataIndex: 'nom', render: v => <b style={{ color: '#1a3c6e' }}>{v}</b> },
    { title: 'Bureau', key: 'bureau', render: r => <Tag color="geekblue">{r.bureau?.nom || '—'}</Tag> },
    {
      title: 'Chef de brigade', key: 'chef', render: r => r.chef ? (
        <Space>
          <Avatar size={28} style={{ background: '#2e7d32', fontSize: 11 }}>{r.chef.prenom?.[0]}{r.chef.nom?.[0]}</Avatar>
          <span>{r.chef.prenom} {r.chef.nom}</span>
        </Space>
      ) : <span style={{ color: '#9ca3af' }}>Non assigné</span>
    },
    {
      title: 'Agents', key: 'agents', render: r => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {(r.agents || []).slice(0, 4).map((a, i) => (
            <Avatar key={i} size={24} style={{ background: ['#1a3c6e', '#2e7d32', '#e65100', '#6a1b9a'][i % 4], fontSize: 9 }}>
              {a.utilisateur?.prenom?.[0]}{a.utilisateur?.nom?.[0]}
            </Avatar>
          ))}
          <Tag>{r._count?.agents || 0}</Tag>
        </div>
      )
    },
    { title: 'Missions', key: 'missions', render: r => <Tag color="orange">{r._count?.ordresMission || 0}</Tag> },
    { title: 'Statut', dataIndex: 'actif', render: v => <span className={`badge badge-${v ? 'success' : 'gray'}`}>{v ? 'Active' : 'Inactive'}</span> },
    {
      title: 'Actions', key: 'actions', render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => openDetail(r)} title="Voir détails" />
          {isChefService && <>
            <Button size="small" icon={<EditOutlined />} type="primary" ghost onClick={() => openEdit(r)} />
            <Popconfirm title="Supprimer cette brigade ?" onConfirm={() => brigadeAPI.delete(r.id).then(() => { message.success('Supprimée'); loadAll() }).catch(e => message.error(e.response?.data?.message || 'Erreur'))} okText="Supprimer" cancelText="Annuler" okButtonProps={{ danger: true }}>
              <Button size="small" icon={<DeleteOutlined />} danger />
            </Popconfirm>
          </>}
        </Space>
      )
    }
  ]

  const br = detailModal.brigade

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <TeamOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>{isChefBureau ? 'Mes Brigades' : 'Gestion des Brigades'}</h1>
          <Tag color="blue">{brigades.length} brigade(s)</Tag>
        </div>
        {isChefService && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
            style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
            Nouvelle brigade
          </Button>
        )}
      </div>

      {isChefBureau && (
        <Alert style={{ marginBottom: 12, borderRadius: 8 }} type="info" showIcon
          message="Mode consultation — Vous consultez les brigades rattachées à votre bureau. Cliquez sur 👁️ pour voir les détails complets." />
      )}

      {/* Cartes par bureau */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        {brigadesByBureau.map(b => b.brigadesList.length > 0 && (
          <Col xs={24} lg={12} key={b.id}>
            <Card size="small" style={{ borderRadius: 12, border: '2px solid #e3f2fd' }}
              title={<span style={{ color: '#1a3c6e', fontWeight: 700 }}>🏢 {b.nom}</span>} bodyStyle={{ padding: 12 }}>
              <Row gutter={[8, 8]}>
                {b.brigadesList.map(br => (
                  <Col xs={12} key={br.id}>
                    <div onClick={() => openDetail(br)}
                      style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e5e7eb', cursor: 'pointer' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#e8f0fe'}
                      onMouseLeave={e => e.currentTarget.style.background = '#f8fafc'}>
                      <div style={{ fontWeight: 700, color: '#2e75b6', fontSize: 13 }}>{br.nom}</div>
                      <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>
                        {br.chef ? `${br.chef.prenom} ${br.chef.nom}` : 'Sans chef'}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <Tag style={{ fontSize: 10 }}>{br._count?.agents || 0} agent(s)</Tag>
                        <Tag color="orange" style={{ fontSize: 10 }}>{br._count?.ordresMission || 0} mission(s)</Tag>
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            </Card>
          </Col>
        ))}
      </Row>

      <div className="stat-card">
        <Table dataSource={brigades} columns={columns} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucune brigade' }} pagination={{ pageSize: 10 }} />
      </div>

      {/* Modal Créer/Modifier */}
      <Modal open={modal.open}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>{modal.record ? 'Modifier la brigade' : 'Nouvelle brigade'}</span>}
        onOk={handleSave} onCancel={() => setModal({ open: false, record: null })}
        okText={modal.record ? 'Enregistrer' : 'Créer'} cancelText="Annuler" width={500}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="nom" label="Nom de la brigade" rules={[{ required: true }]}>
            <Input placeholder="Brigade n°1" />
          </Form.Item>
          <Form.Item name="bureauId" label="Bureau rattaché" rules={[{ required: true }]}>
            <Select placeholder="Sélectionner le bureau" options={bureaux.map(b => ({ value: b.id, label: b.nom }))} />
          </Form.Item>
          <Form.Item name="zoneId" label="Zone affectée" rules={[{ required: true }]}>
            <Select placeholder="Sélectionner la zone" options={zones.map(z => ({ value: z.id, label: z.nom }))} />
          </Form.Item>
          <Form.Item name="chefId" label={
            <span>Chef de brigade <span style={{ color: '#9ca3af', fontSize: 11 }}>— chefs sans brigade assignée + ajout auto comme agent</span></span>
          }>
            <Select allowClear placeholder="Sélectionner un chef de brigade"
              options={chefsDispo.map(u => ({ value: u.id, label: `${u.prenom} ${u.nom} — ${u.email}` }))}
              notFoundContent={<span style={{ color: '#9ca3af', fontSize: 12 }}>Aucun chef de brigade disponible</span>} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Détails Brigade */}
      <Modal open={detailModal.open} onCancel={() => setDetailModal({ open: false, brigade: null })}
        footer={<Button onClick={() => setDetailModal({ open: false, brigade: null })}>Fermer</Button>}
        width={800} title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>🚔 Détails — {br?.nom}</span>}>
        {br && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Brigade">{br.nom}</Descriptions.Item>
              <Descriptions.Item label="Bureau"><Tag color="geekblue">{br.bureau?.nom || '—'}</Tag></Descriptions.Item>
              <Descriptions.Item label="Chef de brigade" span={2}>
                {br.chef ? (
                  <Space>
                    <Avatar size={30} style={{ background: '#2e7d32', fontSize: 12 }}>{br.chef.prenom?.[0]}{br.chef.nom?.[0]}</Avatar>
                    <div>
                      <div style={{ fontWeight: 700 }}>{br.chef.prenom} {br.chef.nom}</div>
                      <div style={{ fontSize: 11, color: '#9ca3af' }}>{br.chef.email}</div>
                    </div>
                  </Space>
                ) : <span style={{ color: '#9ca3af' }}>Non assigné</span>}
              </Descriptions.Item>
              <Descriptions.Item label="Statut">
                <Badge status={br.actif ? 'success' : 'default'} text={br.actif ? 'Active' : 'Inactive'} />
              </Descriptions.Item>
              <Descriptions.Item label="Zones affectées">
                {br.affectationsZone?.length > 0
                  ? br.affectationsZone.map(a => <Tag key={a.id} color="cyan">{a.zone?.nom}</Tag>)
                  : <span style={{ color: '#9ca3af' }}>Aucune zone</span>}
              </Descriptions.Item>
            </Descriptions>

            {/* Agents */}
            <div style={{ fontWeight: 700, color: '#1a3c6e', marginBottom: 8, fontSize: 13 }}>
              <UserOutlined /> Agents ({br.agents?.length || 0})
            </div>
            {br.agents?.length > 0 ? (
              <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
                {br.agents.map((a, i) => (
                  <Col xs={12} sm={8} key={a.id}>
                    <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Avatar size={28} style={{ background: ['#1a3c6e', '#2e7d32', '#e65100', '#6a1b9a'][i % 4], fontSize: 10, flexShrink: 0 }}>
                        {a.utilisateur?.prenom?.[0]}{a.utilisateur?.nom?.[0]}
                      </Avatar>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 12 }}>{a.utilisateur?.prenom} {a.utilisateur?.nom}</div>
                        <div style={{ fontSize: 10, color: '#9ca3af' }}>{a.grade} — {a.matricule}</div>
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            ) : <div style={{ color: '#9ca3af', marginBottom: 16 }}>Aucun agent</div>}

            {/* Dernières missions */}
            <div style={{ fontWeight: 700, color: '#1a3c6e', marginBottom: 8, fontSize: 13 }}>
              <FileTextOutlined /> Dernières missions ({br.ordresMission?.length || 0})
            </div>
            {br.ordresMission?.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    {['Référence', 'Type', 'Zone', 'Date', 'Statut', 'Agents'].map(h => (
                      <th key={h} style={{ padding: '6px 10px', fontSize: 11, fontWeight: 700, color: '#6b7280', borderBottom: '1px solid #e5e7eb', textAlign: 'left' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {br.ordresMission.map(m => (
                    <tr key={m.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '6px 10px' }}><b style={{ color: '#1a3c6e', fontSize: 12 }}>{m.reference}</b></td>
                      <td style={{ padding: '6px 10px', fontSize: 12 }}>{TYPE_MISSION[m.typeMission] || m.typeMission}</td>
                      <td style={{ padding: '6px 10px', fontSize: 12 }}>{m.zone?.nom || '—'}</td>
                      <td style={{ padding: '6px 10px', fontSize: 12 }}>{dayjs(m.dateMission).format('DD/MM/YYYY')}</td>
                      <td style={{ padding: '6px 10px' }}><Tag color={STATUT_COLOR[m.statut]}>{STATUT_LABEL[m.statut]}</Tag></td>
                      <td style={{ padding: '6px 10px' }}>
                        {m.missionAgents?.slice(0, 3).map((ma, i) => (
                          <Avatar key={i} size={20} style={{ background: '#2e75b6', fontSize: 8, marginRight: 2 }}>
                            {ma.agent?.utilisateur?.prenom?.[0]}{ma.agent?.utilisateur?.nom?.[0]}
                          </Avatar>
                        ))}
                        {(m.missionAgents?.length || 0) > 3 && <span style={{ fontSize: 10, color: '#9ca3af' }}>+{m.missionAgents.length - 3}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div style={{ color: '#9ca3af' }}>Aucune mission</div>}
          </div>
        )}
      </Modal>
    </div>
  )
}