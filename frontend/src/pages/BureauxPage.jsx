import React, { useState, useEffect } from 'react'
import { Table, Button, Modal, Form, Input, Select, Space, Popconfirm, message, Tag, Row, Col, Card, Descriptions, Badge, Avatar, Collapse } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, TeamOutlined, BankOutlined, UserOutlined, EyeOutlined, FileTextOutlined } from '@ant-design/icons'
import { bureauAPI, utilisateurAPI, brigadeAPI } from '../services/api'
import dayjs from 'dayjs'

export default function BureauxPage() {
  const [bureaux, setBureaux] = useState([])
  const [chefsDispo, setChefsDispo] = useState([])
  const [brigades, setBrigades] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, record: null })
  const [detailModal, setDetailModal] = useState({ open: false, bureau: null })
  const [form] = Form.useForm()

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [bRes, brRes] = await Promise.all([bureauAPI.getAll(), brigadeAPI.getAll()])
      setBureaux(bRes.data.data || [])
      setBrigades(brRes.data.data || [])
    } catch (e) { message.error('Erreur de chargement') }
    setLoading(false)
  }

  const openCreate = async () => {
    form.resetFields()
    // Charger chefs disponibles (sans bureau)
    try {
      const res = await utilisateurAPI.chefsBureauDispo()
      setChefsDispo(res.data.data || [])
    } catch (e) { setChefsDispo([]) }
    setModal({ open: true, record: null })
  }

  const openEdit = async (record) => {
    form.setFieldsValue(record)
    try {
      const res = await utilisateurAPI.chefsBureauDispo(record.id)
      // Inclure le chef actuel du bureau dans la liste
      const chefs = res.data.data || []
      if (record.chef && !chefs.find(c => c.id === record.chef.id)) chefs.unshift(record.chef)
      setChefsDispo(chefs)
    } catch (e) { setChefsDispo(record.chef ? [record.chef] : []) }
    setModal({ open: true, record })
  }

  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      if (modal.record) { await bureauAPI.update(modal.record.id, vals); message.success('Bureau modifié') }
      else { await bureauAPI.create(vals); message.success('Bureau créé') }
      setModal({ open: false, record: null }); loadAll()
    } catch (e) { if (e.errorFields) return; message.error(e.response?.data?.message || 'Erreur') }
  }

  const STATUT_COLOR = { EN_ATTENTE: 'orange', EN_COURS: 'blue', TERMINEE: 'green', ANNULEE: 'red' }
  const STATUT_LABEL = { EN_ATTENTE: 'En attente', EN_COURS: 'En cours', TERMINEE: 'Terminée', ANNULEE: 'Annulée' }

  const columns = [
    { title: 'Nom du bureau', dataIndex: 'nom', render: v => <b style={{ color: '#1a3c6e' }}>{v}</b> },
    {
      title: 'Chef de bureau', key: 'chef', render: r => r.chef ? (
        <Space><Avatar size={28} style={{ background: '#e65100', fontSize: 11 }}>{r.chef.prenom?.[0]}{r.chef.nom?.[0]}</Avatar>
          <span>{r.chef.prenom} {r.chef.nom}</span></Space>
      ) : <span style={{ color: '#9ca3af' }}>Non assigné</span>
    },
    { title: 'Brigades', key: 'brigades', render: r => <Tag color="blue" icon={<TeamOutlined />}>{r._count?.brigades || 0} brigade(s)</Tag> },
    { title: 'Statut', dataIndex: 'actif', render: v => <span className={`badge badge-${v ? 'success' : 'gray'}`}>{v ? 'Actif' : 'Inactif'}</span> },
    {
      title: 'Actions', key: 'actions', render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setDetailModal({ open: true, bureau: r })} title="Voir détails" />
          <Button size="small" icon={<EditOutlined />} type="primary" ghost onClick={() => openEdit(r)} />
          <Popconfirm title="Supprimer ce bureau ?" onConfirm={() => bureauAPI.delete(r.id).then(() => { message.success('Supprimé'); loadAll() }).catch(e => message.error(e.response?.data?.message || 'Erreur'))} okText="Supprimer" cancelText="Annuler" okButtonProps={{ danger: true }}>
            <Button size="small" icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      )
    }
  ]

  const detailBureau = detailModal.bureau
  const brigadesDuBureau = brigades.filter(b => b.bureauId === detailBureau?.id)

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BankOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>Gestion des Bureaux</h1>
          <Tag color="blue">{bureaux.length} bureau(x)</Tag>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}
          style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
          Nouveau bureau
        </Button>
      </div>

      {/* Cartes résumé */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        {bureaux.map(b => (
          <Col xs={24} sm={12} lg={8} key={b.id}>
            <Card size="small" style={{ borderRadius: 12, border: '1px solid #e5e7eb', cursor: 'pointer' }}
              bodyStyle={{ padding: '16px 20px' }} onClick={() => setDetailModal({ open: true, bureau: b })}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 700, color: '#1a3c6e', fontSize: 15 }}>{b.nom}</div>
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                    {b.chef ? `Chef : ${b.chef.prenom} ${b.chef.nom}` : 'Sans chef'}
                  </div>
                  {b.description && <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{b.description}</div>}
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#2e75b6' }}>{b._count?.brigades || 0}</div>
                  <div style={{ fontSize: 11, color: '#9ca3af' }}>brigade(s)</div>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <div className="stat-card">
        <Table dataSource={bureaux} columns={columns} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucun bureau' }} pagination={{ pageSize: 10 }} />
      </div>

      {/* Modal Créer/Modifier */}
      <Modal open={modal.open}
        title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>{modal.record ? 'Modifier le bureau' : 'Nouveau bureau'}</span>}
        onOk={handleSave} onCancel={() => setModal({ open: false, record: null })}
        okText={modal.record ? 'Enregistrer' : 'Créer'} cancelText="Annuler" width={500}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="nom" label="Nom du bureau" rules={[{ required: true, message: 'Nom requis' }]}>
            <Input placeholder="Bureau de contrôle n°1" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} placeholder="Description du bureau..." />
          </Form.Item>
          <Form.Item name="chefId" label={
            <span>Chef de bureau <span style={{ color: '#9ca3af', fontSize: 11 }}>— uniquement les chefs sans bureau assigné</span></span>
          }>
            <Select allowClear placeholder="Sélectionner un chef de bureau"
              options={chefsDispo.map(u => ({ value: u.id, label: `${u.prenom} ${u.nom} — ${u.email}` }))}
              notFoundContent={<span style={{ color: '#9ca3af', fontSize: 12 }}>Aucun chef de bureau disponible</span>} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Détails Bureau */}
      <Modal open={detailModal.open} onCancel={() => setDetailModal({ open: false, bureau: null })}
        footer={<Button onClick={() => setDetailModal({ open: false, bureau: null })}>Fermer</Button>}
        width={750} title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>🏢 Détails — {detailBureau?.nom}</span>}>
        {detailBureau && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Nom">{detailBureau.nom}</Descriptions.Item>
              <Descriptions.Item label="Statut">
                <Badge status={detailBureau.actif ? 'success' : 'default'} text={detailBureau.actif ? 'Actif' : 'Inactif'} />
              </Descriptions.Item>
              <Descriptions.Item label="Chef de bureau" span={2}>
                {detailBureau.chef ? (
                  <Space>
                    <Avatar size={28} style={{ background: '#e65100', fontSize: 11 }}>{detailBureau.chef.prenom?.[0]}{detailBureau.chef.nom?.[0]}</Avatar>
                    <div>
                      <div style={{ fontWeight: 700 }}>{detailBureau.chef.prenom} {detailBureau.chef.nom}</div>
                      <div style={{ fontSize: 11, color: '#9ca3af' }}>{detailBureau.chef.email}</div>
                    </div>
                  </Space>
                ) : <span style={{ color: '#9ca3af' }}>Non assigné</span>}
              </Descriptions.Item>
              {detailBureau.description && (
                <Descriptions.Item label="Description" span={2}>{detailBureau.description}</Descriptions.Item>
              )}
              <Descriptions.Item label="Nombre de brigades">
                <Tag color="blue">{brigadesDuBureau.length}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Nombre d'agents">
                <Tag color="green">{brigadesDuBureau.reduce((s, b) => s + (b._count?.agents || 0), 0)}</Tag>
              </Descriptions.Item>
            </Descriptions>

            {/* Brigades du bureau */}
            <div style={{ fontWeight: 700, color: '#1a3c6e', marginBottom: 8, fontSize: 13 }}>
              <TeamOutlined /> Brigades rattachées ({brigadesDuBureau.length})
            </div>
            {brigadesDuBureau.length === 0 ? (
              <div style={{ color: '#9ca3af', textAlign: 'center', padding: 16 }}>Aucune brigade rattachée</div>
            ) : (
              <Row gutter={[8, 8]}>
                {brigadesDuBureau.map(br => (
                  <Col xs={24} sm={12} key={br.id}>
                    <div style={{ padding: 12, background: '#f8fafc', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                      <div style={{ fontWeight: 700, color: '#2e75b6', marginBottom: 4 }}>{br.nom}</div>
                      <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>
                        Chef : {br.chef ? `${br.chef.prenom} ${br.chef.nom}` : 'Non assigné'}
                      </div>
                      <Tag color="purple" style={{ fontSize: 10 }}>{br._count?.agents || 0} agent(s)</Tag>
                      <Tag color="orange" style={{ fontSize: 10 }}>{br._count?.ordresMission || 0} mission(s)</Tag>
                      {br.agents?.slice(0, 4).map((a, i) => (
                        <Avatar key={i} size={22} style={{ background: ['#1a3c6e', '#2e7d32', '#e65100', '#6a1b9a'][i % 4], fontSize: 9, margin: '2px 1px' }}>
                          {a.utilisateur?.prenom?.[0]}{a.utilisateur?.nom?.[0]}
                        </Avatar>
                      ))}
                    </div>
                  </Col>
                ))}
              </Row>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}