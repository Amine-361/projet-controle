import React, { useState, useEffect } from 'react'
import { Row, Col, Card, Avatar, Tag, Descriptions, Spin, message, Button, Modal, Form, Input, Divider } from 'antd'
import {
    UserOutlined, BankOutlined, TeamOutlined, FileTextOutlined,
    EnvironmentOutlined, LockOutlined, EditOutlined, CheckCircleOutlined,
    PhoneOutlined, MailOutlined, IdcardOutlined, CalendarOutlined
} from '@ant-design/icons'
import { authAPI } from '../services/api'
import useAuthStore from '../store/authStore'
import dayjs from 'dayjs'

const ROLE_LABELS = {
    CHEF_SERVICE: 'Chef de Service',
    CHEF_BUREAU: 'Chef de Bureau',
    CHEF_BRIGADE: 'Chef de Brigade',
    AGENT: 'Agent de Contrôle',
}
const ROLE_COLORS = {
    CHEF_SERVICE: '#1a3c6e',
    CHEF_BUREAU: '#e65100',
    CHEF_BRIGADE: '#2e7d32',
    AGENT: '#6a1b9a',
}
const STATUT_COLOR = { EN_ATTENTE: 'orange', EN_COURS: 'blue', TERMINEE: 'green', ANNULEE: 'red' }
const STATUT_LABEL = { EN_ATTENTE: 'En attente', EN_COURS: 'En cours', TERMINEE: 'Terminée', ANNULEE: 'Annulée' }

export default function ProfilePage() {
    const [profil, setProfil] = useState(null)
    const [loading, setLoading] = useState(true)
    const [pwdModal, setPwdModal] = useState(false)
    const [pwdLoading, setPwdLoading] = useState(false)
    const [form] = Form.useForm()
    const { user } = useAuthStore()

    useEffect(() => { loadProfil() }, [])

    const loadProfil = async () => {
        setLoading(true)
        try {
            const res = await authAPI.getMe()
            setProfil(res.data.data)
        } catch (e) { message.error('Erreur de chargement du profil') }
        setLoading(false)
    }

    const handleChangePassword = async () => {
        try {
            const vals = await form.validateFields()
            if (vals.nouveauMotDePasse !== vals.confirmation) {
                return message.error('Les mots de passe ne correspondent pas')
            }
            setPwdLoading(true)
            await authAPI.changerMotDePasse({ ancienMotDePasse: vals.ancienMotDePasse, nouveauMotDePasse: vals.nouveauMotDePasse })
            message.success('Mot de passe modifié avec succès')
            setPwdModal(false)
            form.resetFields()
        } catch (e) {
            message.error(e.response?.data?.message || 'Erreur')
        }
        setPwdLoading(false)
    }

    if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>
    if (!profil) return null

    const roleColor = ROLE_COLORS[profil.role] || '#1a3c6e'
    const roleLabel = ROLE_LABELS[profil.role] || profil.role

    // ── Sections selon rôle ──
    const agent = profil.agent
    const bureauDirige = profil.bureauDirige
    const brigadeDirigee = profil.brigadeDirigee

    return (
        <div>
            <div className="page-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <UserOutlined style={{ fontSize: 22, color: '#1a3c6e' }} />
                    <h1>Mon Profil</h1>
                </div>
                <Button icon={<LockOutlined />} onClick={() => setPwdModal(true)}
                    style={{ fontWeight: 600 }}>
                    Changer le mot de passe
                </Button>
            </div>

            <Row gutter={[16, 16]}>
                {/* Carte identité */}
                <Col xs={24} lg={8}>
                    <div className="stat-card" style={{ textAlign: 'center', padding: '32px 24px' }}>
                        <Avatar size={80} style={{ background: `linear-gradient(135deg,${roleColor},${roleColor}cc)`, fontSize: 28, fontWeight: 800, marginBottom: 16 }}>
                            {profil.prenom?.[0]}{profil.nom?.[0]}
                        </Avatar>
                        <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e' }}>{profil.prenom} {profil.nom}</div>
                        <Tag style={{ marginTop: 8, padding: '4px 12px', fontSize: 13, fontWeight: 700, background: roleColor + '18', color: roleColor, border: `1px solid ${roleColor}44` }}>
                            {roleLabel}
                        </Tag>
                        <Divider style={{ margin: '16px 0' }} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151' }}>
                                <MailOutlined style={{ color: roleColor }} />
                                <span>{profil.email}</span>
                            </div>
                            {profil.telephone && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151' }}>
                                    <PhoneOutlined style={{ color: roleColor }} />
                                    <span>{profil.telephone}</span>
                                </div>
                            )}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151' }}>
                                <CalendarOutlined style={{ color: roleColor }} />
                                <span>Membre depuis {dayjs(profil.createdAt).format('DD/MM/YYYY')}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                                <CheckCircleOutlined style={{ color: profil.actif ? '#2e7d32' : '#9ca3af' }} />
                                <span style={{ color: profil.actif ? '#2e7d32' : '#9ca3af', fontWeight: 600 }}>
                                    {profil.actif ? 'Compte actif' : 'Compte inactif'}
                                </span>
                            </div>
                        </div>
                    </div>
                </Col>

                {/* Détails selon rôle */}
                <Col xs={24} lg={16}>

                    {/* ── AGENT ── */}
                    {(profil.role === 'AGENT' || profil.role === 'CHEF_BRIGADE') && agent && (
                        <div className="stat-card" style={{ marginBottom: 16 }}>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#1a3c6e', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <IdcardOutlined /> Informations Agent
                            </div>
                            <Descriptions bordered size="small" column={2}>
                                <Descriptions.Item label="Matricule">
                                    <code style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: 4, fontWeight: 700 }}>{agent.matricule}</code>
                                </Descriptions.Item>
                                <Descriptions.Item label="Grade">
                                    <Tag color="blue">{agent.grade}</Tag>
                                </Descriptions.Item>
                                <Descriptions.Item label="Disponibilité">
                                    <Tag color={agent.disponible ? 'green' : 'orange'}>{agent.disponible ? 'Disponible' : 'En mission'}</Tag>
                                </Descriptions.Item>
                            </Descriptions>

                            {/* Brigade */}
                            {agent.brigade && (
                                <>
                                    <Divider style={{ margin: '16px 0 12px' }} />
                                    <div style={{ fontWeight: 700, fontSize: 13, color: '#2e7d32', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <TeamOutlined /> Brigade : {agent.brigade.nom}
                                    </div>
                                    <Descriptions bordered size="small" column={2}>
                                        <Descriptions.Item label="Chef de brigade">
                                            {agent.brigade.chef
                                                ? <span>{agent.brigade.chef.prenom} {agent.brigade.chef.nom}</span>
                                                : <span style={{ color: '#9ca3af' }}>Non assigné</span>}
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Nombre d'agents">
                                            <Tag color="purple">{agent.brigade._count?.agents || 0} agent(s)</Tag>
                                        </Descriptions.Item>
                                        <Descriptions.Item label="Missions">
                                            <Tag color="orange">{agent.brigade._count?.ordresMission || 0} mission(s)</Tag>
                                        </Descriptions.Item>
                                    </Descriptions>

                                    {/* Bureau */}
                                    {agent.brigade.bureau && (
                                        <>
                                            <Divider style={{ margin: '12px 0' }} />
                                            <div style={{ fontWeight: 700, fontSize: 13, color: '#e65100', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                                                <BankOutlined /> Bureau : {agent.brigade.bureau.nom}
                                            </div>
                                            <Descriptions bordered size="small" column={1}>
                                                {agent.brigade.bureau.description && (
                                                    <Descriptions.Item label="Description">{agent.brigade.bureau.description}</Descriptions.Item>
                                                )}
                                            </Descriptions>
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {/* ── CHEF BUREAU ── */}
                    {profil.role === 'CHEF_BUREAU' && bureauDirige && (
                        <div className="stat-card" style={{ marginBottom: 16 }}>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#e65100', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <BankOutlined /> Bureau que vous dirigez : {bureauDirige.nom}
                            </div>
                            {bureauDirige.description && (
                                <p style={{ color: '#6b7280', fontSize: 13, marginBottom: 12 }}>{bureauDirige.description}</p>
                            )}
                            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                                <Col xs={12}>
                                    <div style={{ padding: '12px 16px', background: '#e3f2fd', borderRadius: 8, textAlign: 'center' }}>
                                        <div style={{ fontSize: 28, fontWeight: 800, color: '#1a3c6e' }}>{bureauDirige._count?.brigades || 0}</div>
                                        <div style={{ fontSize: 12, color: '#6b7280' }}>Brigade(s)</div>
                                    </div>
                                </Col>
                                <Col xs={12}>
                                    <div style={{ padding: '12px 16px', background: '#e8f5e9', borderRadius: 8, textAlign: 'center' }}>
                                        <div style={{ fontSize: 28, fontWeight: 800, color: '#2e7d32' }}>
                                            {(bureauDirige.brigades || []).reduce((s, b) => s + (b._count?.agents || 0), 0)}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#6b7280' }}>Agent(s)</div>
                                    </div>
                                </Col>
                            </Row>

                            <div style={{ fontWeight: 700, fontSize: 13, color: '#1a3c6e', marginBottom: 8 }}>
                                <TeamOutlined /> Brigades rattachées ({bureauDirige.brigades?.length || 0})
                            </div>
                            <Row gutter={[8, 8]}>
                                {(bureauDirige.brigades || []).map((br, i) => (
                                    <Col xs={24} sm={12} key={br.id}>
                                        <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                                            <div style={{ fontWeight: 700, color: '#2e75b6', fontSize: 13 }}>{br.nom}</div>
                                            <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>
                                                Chef : {br.chef ? `${br.chef.prenom} ${br.chef.nom}` : 'Non assigné'}
                                            </div>
                                            <div style={{ marginTop: 4, display: 'flex', gap: 4 }}>
                                                <Tag style={{ fontSize: 10 }}>{br._count?.agents || 0} agent(s)</Tag>
                                                <Tag color="orange" style={{ fontSize: 10 }}>{br._count?.ordresMission || 0} mission(s)</Tag>
                                            </div>
                                        </div>
                                    </Col>
                                ))}
                                {(!bureauDirige.brigades || bureauDirige.brigades.length === 0) && (
                                    <Col xs={24}><div style={{ color: '#9ca3af', fontSize: 13 }}>Aucune brigade rattachée</div></Col>
                                )}
                            </Row>
                        </div>
                    )}

                    {/* ── CHEF BRIGADE ── */}
                    {profil.role === 'CHEF_BRIGADE' && brigadeDirigee && (
                        <div className="stat-card" style={{ marginBottom: 16 }}>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#2e7d32', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <TeamOutlined /> Brigade que vous dirigez : {brigadeDirigee.nom}
                            </div>
                            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
                                <Descriptions.Item label="Bureau">
                                    <Tag color="geekblue">{brigadeDirigee.bureau?.nom || '—'}</Tag>
                                </Descriptions.Item>
                                <Descriptions.Item label="Missions">
                                    <Tag color="orange">{brigadeDirigee._count?.ordresMission || 0}</Tag>
                                </Descriptions.Item>
                            </Descriptions>

                            <div style={{ fontWeight: 700, fontSize: 13, color: '#1a3c6e', marginBottom: 8 }}>
                                <UserOutlined /> Agents de votre brigade ({brigadeDirigee.agents?.length || 0})
                            </div>
                            <Row gutter={[8, 8]}>
                                {(brigadeDirigee.agents || []).map((a, i) => (
                                    <Col xs={24} sm={8} key={a.id}>
                                        <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <Avatar size={28} style={{ background: ['#1a3c6e', '#2e7d32', '#e65100', '#6a1b9a'][i % 4], fontSize: 10, flexShrink: 0 }}>
                                                {a.utilisateur?.prenom?.[0]}{a.utilisateur?.nom?.[0]}
                                            </Avatar>
                                            <div>
                                                <div style={{ fontWeight: 600, fontSize: 12 }}>{a.utilisateur?.prenom} {a.utilisateur?.nom}</div>
                                                <div style={{ fontSize: 10, color: '#9ca3af' }}>{a.grade}</div>
                                            </div>
                                        </div>
                                    </Col>
                                ))}
                            </Row>
                        </div>
                    )}

                    {/* ── CHEF SERVICE ── */}
                    {profil.role === 'CHEF_SERVICE' && (
                        <div className="stat-card">
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#1a3c6e', marginBottom: 12 }}>
                                🏛️ Chef de Service — Wilaya de Guelma
                            </div>
                            <p style={{ color: '#6b7280', fontSize: 13 }}>
                                Vous avez accès à l'ensemble du système. Vous supervisez tous les bureaux, brigades, agents et opérations de contrôle commercial de la wilaya.
                            </p>
                            <div style={{ padding: '12px 16px', background: 'linear-gradient(135deg,#1a3c6e18,#2e75b618)', borderRadius: 8, border: '1px solid #2e75b633' }}>
                                <div style={{ fontWeight: 700, color: '#1a3c6e', fontSize: 13 }}>Droits complets :</div>
                                <div style={{ fontSize: 12, color: '#374151', marginTop: 4, lineHeight: 1.8 }}>
                                    ✅ Gestion des bureaux et brigades<br />
                                    ✅ Création des ordres de mission<br />
                                    ✅ Consultation de toutes les fiches d'activité et PV<br />
                                    ✅ Gestion des utilisateurs<br />
                                    ✅ Accès aux statistiques complètes<br />
                                    ✅ Journal des activités et traçabilité
                                </div>
                            </div>
                        </div>
                    )}

                </Col>
            </Row>

            {/* Modal changement mot de passe */}
            <Modal open={pwdModal}
                title={<span style={{ fontWeight: 700, color: '#1a3c6e' }}><LockOutlined /> Changer le mot de passe</span>}
                onOk={handleChangePassword} onCancel={() => { setPwdModal(false); form.resetFields() }}
                okText="Enregistrer" cancelText="Annuler" confirmLoading={pwdLoading} width={440}>
                <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
                    <Form.Item name="ancienMotDePasse" label="Mot de passe actuel" rules={[{ required: true, message: 'Requis' }]}>
                        <Input.Password placeholder="Votre mot de passe actuel" />
                    </Form.Item>
                    <Form.Item name="nouveauMotDePasse" label="Nouveau mot de passe" rules={[{ required: true, min: 8, message: 'Min. 8 caractères' }]}>
                        <Input.Password placeholder="Nouveau mot de passe (min. 8 caractères)" />
                    </Form.Item>
                    <Form.Item name="confirmation" label="Confirmer le nouveau mot de passe" rules={[{ required: true, message: 'Requis' }]}>
                        <Input.Password placeholder="Répéter le nouveau mot de passe" />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    )
}