import React, { useState, useEffect } from 'react'
import { Layout, Menu, Avatar, Dropdown, Space, Badge, Popover, List, Button, Tag } from 'antd'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import {
  DashboardOutlined, TeamOutlined, UserOutlined, EnvironmentOutlined,
  ShopOutlined, FileTextOutlined, FormOutlined, WarningOutlined,
  CalendarOutlined, BulbOutlined, BarChartOutlined, LogoutOutlined,
  SettingOutlined, BankOutlined, MenuFoldOutlined, MenuUnfoldOutlined,
  SafetyCertificateOutlined, HistoryOutlined, BellOutlined, CheckOutlined,
} from '@ant-design/icons'
import useAuthStore from '../store/authStore'
import { notificationAPI, ordreMissionAPI } from '../services/api'
import { message } from 'antd'
import dayjs from 'dayjs'

const { Sider, Header, Content } = Layout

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
const TYPE_NOTIF_COLOR = { MISSION: '#1a3c6e', INFO: '#2e7d32', ALERT: '#c62828' }

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [nonLues, setNonLues] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const selectedKey = '/' + location.pathname.split('/')[1]

  // Charger notifications toutes les 30s
  useEffect(() => {
    loadNotifications()
    const interval = setInterval(loadNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  const loadNotifications = async () => {
    try {
      const res = await notificationAPI.getAll()
      setNotifications(res.data.data || [])
      setNonLues(res.data.nonLues || 0)
    } catch (e) { }
  }

  const marquerLu = async (id) => {
    await notificationAPI.lire(id).catch(() => { })
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, lu: true } : n))
    setNonLues(prev => Math.max(0, prev - 1))
  }

  const marquerToutLu = async () => {
    await notificationAPI.lireTout().catch(() => { })
    setNotifications(prev => prev.map(n => ({ ...n, lu: true })))
    setNonLues(0)
  }

  const allMenuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: 'Tableau de bord', roles: ['ALL'] },
    {
      type: 'group', label: 'Organisation', children: [
        { key: '/bureaux', icon: <BankOutlined />, label: 'Bureaux', roles: ['CHEF_SERVICE'] },
        { key: '/brigades', icon: <TeamOutlined />, label: 'Brigades', roles: ['CHEF_SERVICE', 'CHEF_BUREAU'] },
        { key: '/agents', icon: <UserOutlined />, label: 'Agents', roles: ['CHEF_SERVICE', 'CHEF_BRIGADE'] },
      ]
    },
    {
      type: 'group', label: 'Terrain', children: [
        { key: '/zones', icon: <EnvironmentOutlined />, label: 'Zones de contrôle', roles: ['CHEF_SERVICE', 'CHEF_BUREAU'] },
        { key: '/commercants', icon: <ShopOutlined />, label: 'Commerçants', roles: ['ALL'] },
        { key: '/missions', icon: <FileTextOutlined />, label: 'Ordres de mission', roles: ['CHEF_SERVICE', 'CHEF_BUREAU', 'CHEF_BRIGADE'] },
        { key: '/activites', icon: <FormOutlined />, label: "Fiches d'activité", roles: ['ALL'] },
        { key: '/violations', icon: <WarningOutlined />, label: 'Violations & PV', roles: ['ALL'] },
      ]
    },
    {
      type: 'group', label: 'Planification', children: [
        { key: '/plans', icon: <CalendarOutlined />, label: 'Plans de contrôle', roles: ['CHEF_SERVICE', 'CHEF_BUREAU'] },
        { key: '/recommandations', icon: <BulbOutlined />, label: 'Recommandations', roles: ['CHEF_SERVICE', 'CHEF_BUREAU'] },
        { key: '/statistiques', icon: <BarChartOutlined />, label: 'Statistiques', roles: ['CHEF_SERVICE', 'CHEF_BUREAU'] },
      ]
    },
    {
      type: 'group', label: 'Administration', children: [
        { key: '/journal', icon: <HistoryOutlined />, label: 'Journal & Traçabilité', roles: ['CHEF_SERVICE', 'CHEF_BUREAU'] },
        { key: '/utilisateurs', icon: <SettingOutlined />, label: 'Utilisateurs', roles: ['CHEF_SERVICE'] },
      ]
    },
  ]

  const filterMenu = (items) => items
    .filter(item => !item.roles || item.roles.includes('ALL') || item.roles.includes(user?.role))
    .map(item => ({ ...item, children: item.children ? filterMenu(item.children) : undefined }))
    .filter(item => !item.children || item.children.length > 0)

  const menuItems = filterMenu(allMenuItems)

  const userMenu = [
    { key: 'profile', label: 'Mon profil', icon: <UserOutlined /> },
    { key: 'password', label: 'Changer le mot de passe', icon: <SettingOutlined /> },
    { type: 'divider' },
    { key: 'logout', label: 'Se déconnecter', icon: <LogoutOutlined />, danger: true },
  ]

  const notifContent = (
    <div style={{ width: 340 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0 12px', borderBottom: '1px solid #e5e7eb' }}>
        <span style={{ fontWeight: 700, color: '#1a1a2e', fontSize: 14 }}>
          Notifications {nonLues > 0 && <Tag color="blue" style={{ marginLeft: 4 }}>{nonLues} nouvelles</Tag>}
        </span>
        {nonLues > 0 && (
          <Button size="small" type="text" icon={<CheckOutlined />} onClick={marquerToutLu} style={{ fontSize: 11, color: '#6b7280' }}>
            Tout marquer lu
          </Button>
        )}
      </div>
      <div style={{ maxHeight: 380, overflowY: 'auto' }}>
        {notifications.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#9ca3af', fontSize: 13 }}>
            Aucune notification
          </div>
        ) : notifications.map(n => (
          <div key={n.id}
            onClick={() => !n.lu && marquerLu(n.id)}
            style={{
              padding: '10px 4px', borderBottom: '1px solid #f3f4f6', cursor: n.lu ? 'default' : 'pointer',
              background: n.lu ? 'transparent' : '#f0f7ff',
              borderLeft: `3px solid ${n.lu ? 'transparent' : TYPE_NOTIF_COLOR[n.type] || '#2e75b6'}`,
              paddingLeft: 10, borderRadius: 4, marginBottom: 2
            }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ fontWeight: n.lu ? 500 : 700, fontSize: 13, color: '#1a1a2e', flex: 1 }}>{n.titre}</div>
              {!n.lu && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2e75b6', flexShrink: 0, marginTop: 4, marginLeft: 6 }} />}
            </div>
            <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2, lineHeight: 1.4 }}>{n.message}</div>
            {n.type === 'MISSION' && n.cibleId && (
              <Button size="small" type="primary" 
                style={{ background: '#2e7d32', border: 'none', height: 24, fontSize: 10, marginTop: 6 }}
                onClick={(e) => {
                  e.stopPropagation()
                  ordreMissionAPI.commencer(n.cibleId).then(() => {
                    message.success('Mission démarrée depuis la notification')
                    marquerLu(n.id)
                  }).catch(() => message.error('Erreur lors du démarrage'))
                }}>
                Démarrer la mission
              </Button>
            )}
            <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 4 }}>{dayjs(n.createdAt).format('DD/MM/YYYY HH:mm')}</div>
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} width={240} collapsedWidth={60}
        style={{ background: '#0f2447', position: 'fixed', height: '100vh', left: 0, top: 0, zIndex: 100, overflow: 'auto', boxShadow: '4px 0 20px rgba(0,0,0,0.3)' }}
        trigger={null}>
        {!collapsed ? (
          <div className="sidebar-logo">
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#2e75b6,#00b0f0)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
              <SafetyCertificateOutlined style={{ fontSize: 22, color: '#fff' }} />
            </div>
            <h2>Contrôle des Pratiques<br />Commerciales</h2>
            <span>Wilaya de Guelma</span>
          </div>
        ) : (
          <div style={{ padding: '16px 0', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            <SafetyCertificateOutlined style={{ fontSize: 22, color: '#2e75b6' }} />
          </div>
        )}
        <Menu theme="dark" mode="inline" selectedKeys={[selectedKey]}
          style={{ background: 'transparent', border: 'none', marginTop: 8 }}
          items={menuItems} onClick={({ key }) => navigate(key)} />
      </Sider>

      <Layout style={{ marginLeft: collapsed ? 60 : 240, transition: 'margin 0.2s' }}>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb', position: 'sticky', top: 0, zIndex: 99, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <button onClick={() => setCollapsed(!collapsed)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#6b7280', padding: '4px 8px' }}>
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </button>
          <Space size={16}>
            {/* Cloche notifications */}
            <Popover content={notifContent} trigger="click" open={notifOpen} onOpenChange={setNotifOpen} placement="bottomRight">
              <Badge count={nonLues} size="small">
                <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px 8px', borderRadius: 8, color: '#6b7280', fontSize: 18 }}>
                  <BellOutlined />
                </button>
              </Badge>
            </Popover>

            <Dropdown menu={{
              items: userMenu, onClick: ({ key }) => {
                if (key === 'logout') { logout(); navigate('/login') }
                if (key === 'profile') { navigate('/profile') }
                if (key === 'password') { navigate('/profile') }
              }
            }} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar style={{ background: ROLE_COLORS[user?.role] || '#1a3c6e', fontWeight: 700 }} size={36}>
                  {user?.prenom?.[0]}{user?.nom?.[0]}
                </Avatar>
                <div style={{ lineHeight: 1.3 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1a1a2e' }}>{user?.prenom} {user?.nom}</div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: ROLE_COLORS[user?.role] || '#1a3c6e' }}>{ROLE_LABELS[user?.role]}</div>
                </div>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ padding: '24px', background: '#f0f4f8', minHeight: 'calc(100vh - 64px)' }}>
          <div className="fade-in"><Outlet /></div>
        </Content>
      </Layout>
    </Layout>
  )
}