import React, { useState, useEffect } from 'react'
import { Table, Button, Modal, Form, Input, Select, Space, Popconfirm, message, Avatar, Tag, Alert } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, UserOutlined } from '@ant-design/icons'
import { agentAPI, brigadeAPI, utilisateurAPI } from '../services/api'
import useAuthStore from '../store/authStore'

export default function AgentsPage() {
  const [agents, setAgents] = useState([])
  const [brigades, setBrigades] = useState([])
  const [utilisateurs, setUtilisateurs] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState({ open: false, record: null })
  const [form] = Form.useForm()
  const { user } = useAuthStore()
  const isChefBrigade = user?.role === 'CHEF_BRIGADE'

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    try {
      const [aRes, brRes, uRes] = await Promise.all([agentAPI.getAll(), brigadeAPI.getAll(), utilisateurAPI.getAll()])
      let agentsList = aRes.data.data || []
      let brigadesList = brRes.data.data || []

      // CHEF_BRIGADE : filtre sur sa propre brigade
      if (isChefBrigade) {
        // Trouver la brigade dont il est chef
        const maBrigade = brigadesList.find(b => b.chefId === user.id)
        if (maBrigade) {
          agentsList = agentsList.filter(a => a.brigadeId === maBrigade.id)
          brigadesList = [maBrigade]
        }
      }

      setAgents(agentsList)
      setBrigades(brigadesList)
      setUtilisateurs((uRes.data.data || []).filter(u => ['AGENT', 'CHEF_BRIGADE'].includes(u.role)))
    } catch (e) { message.error('Erreur') }
    setLoading(false)
  }

  const handleSave = async () => {
    try {
      const vals = await form.validateFields()
      if (modal.record) { await agentAPI.update(modal.record.id, vals); message.success('Agent modifié') }
      else { await agentAPI.create(vals); message.success('Agent ajouté') }
      setModal({ open: false, record: null }); loadAll()
    } catch (e) { if (e.errorFields) return; message.error(e.response?.data?.message || 'Erreur') }
  }

  const GRADE_COLORS = { 'Chef de brigade': '#2e7d32', 'Agent principal': '#1a3c6e', 'Agent': '#6a1b9a' }

  const columns = [
    {
      title: '', key: 'avatar', width: 50, render: (_, r) => (
        <Avatar size={36} style={{ background: GRADE_COLORS[r.grade] || '#1a3c6e', fontWeight: 700, fontSize: 12 }}>
          {r.utilisateur?.prenom?.[0]}{r.utilisateur?.nom?.[0]}
        </Avatar>
      )
    },
    {
      title: 'Nom complet', key: 'nom', render: r => (
        <div>
          <div style={{ fontWeight: 700, color: '#1a1a2e' }}>{r.utilisateur?.prenom} {r.utilisateur?.nom}</div>
          <div style={{ fontSize: 11, color: '#9ca3af' }}>{r.utilisateur?.email}</div>
        </div>
      )
    },
    { title: 'Matricule', dataIndex: 'matricule', render: v => <code style={{ background: '#f1f5f9', padding: '2px 6px', borderRadius: 4 }}>{v}</code> },
    { title: 'Grade', dataIndex: 'grade', render: v => <Tag color={{ 'Chef de brigade': 'green', 'Agent principal': 'blue', 'Agent': 'purple' }[v] || 'default'}>{v}</Tag> },
    { title: 'Brigade', key: 'brigade', render: r => <span style={{ color: '#2e75b6', fontWeight: 600 }}>{r.brigade?.nom || '—'}</span> },
    { title: 'Téléphone', key: 'tel', render: r => r.utilisateur?.telephone || '—' },
    {
      title: 'Disponibilité', dataIndex: 'disponible', render: v => (
        <span className={`badge badge-${v ? 'success' : 'warning'}`}>{v ? 'Disponible' : 'En mission'}</span>
      )
    },
    ...(!isChefBrigade ? [{
      title: 'Actions', key: 'actions', render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} type="primary" ghost
            onClick={() => { form.setFieldsValue({ ...r, utilisateurId: r.utilisateurId, brigadeId: r.brigadeId }); setModal({ open: true, record: r }) }} />
          <Popconfirm title="Supprimer cet agent ?" onConfirm={() => agentAPI.delete(r.id).then(() => { message.success('Agent supprimé'); loadAll() }).catch(e => message.error(e.response?.data?.message || 'Erreur'))} okText="Supprimer" cancelText="Annuler" okButtonProps={{ danger: true }}>
            <Button size="small" icon={<DeleteOutlined />} danger />
          </Popconfirm>
        </Space>
      )
    }] : [])
  ]

  const availableUsers = utilisateurs.filter(u => !agents.find(a => a.utilisateurId === u.id) || (modal.record && modal.record.utilisateurId === u.id))

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <UserOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
          <h1>Gestion des Agents</h1>
          <Tag color="blue">{agents.length} agent(s)</Tag>
          <Tag color="green">{agents.filter(a => a.disponible).length} disponible(s)</Tag>
        </div>
        {!isChefBrigade && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setModal({ open: true, record: null }) }}
            style={{ background: 'linear-gradient(135deg,#1a3c6e,#2e75b6)', border: 'none', fontWeight: 600 }}>
            Ajouter un agent
          </Button>
        )}
      </div>

      {isChefBrigade && (
        <Alert style={{ marginBottom: 12, borderRadius: 8 }} type="info" showIcon
          message="Mode consultation — Vous consultez les agents de votre brigade." />
      )}

      <div className="stat-card">
        <Table dataSource={agents} columns={columns} rowKey="id" loading={loading}
          locale={{ emptyText: 'Aucun agent' }} pagination={{ pageSize: 10 }} />
      </div>

      {!isChefBrigade && (
        <Modal open={modal.open}
          title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}>{modal.record ? "Modifier l'agent" : 'Ajouter un agent'}</span>}
          onOk={handleSave} onCancel={() => setModal({ open: false, record: null })}
          okText={modal.record ? 'Enregistrer' : 'Ajouter'} cancelText="Annuler" width={500}>
          <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
            {!modal.record && (
              <Form.Item name="utilisateurId" label="Utilisateur associé" rules={[{ required: true }]}>
                <Select placeholder="Sélectionner un utilisateur" showSearch filterOption={(i, o) => o.label.toLowerCase().includes(i.toLowerCase())}
                  options={availableUsers.map(u => ({ value: u.id, label: `${u.prenom} ${u.nom} (${u.email})` }))} />
              </Form.Item>
            )}
            <Form.Item name="brigadeId" label="Brigade" rules={[{ required: true }]}>
              <Select placeholder="Sélectionner la brigade" options={brigades.map(b => ({ value: b.id, label: b.nom }))} />
            </Form.Item>
            <Form.Item name="matricule" label="Matricule" rules={[{ required: true }]}>
              <Input placeholder="AG-001" />
            </Form.Item>
            <Form.Item name="grade" label="Grade" rules={[{ required: true }]}>
              <Select options={['Chef de brigade', 'Agent principal', 'Agent', 'Inspecteur'].map(v => ({ value: v, label: v }))} />
            </Form.Item>
          </Form>
        </Modal>
      )}
    </div>
  )
}