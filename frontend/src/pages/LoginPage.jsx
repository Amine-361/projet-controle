import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form, Input, Button, message, Divider, ConfigProvider, theme } from 'antd'
import { UserOutlined, LockOutlined, SafetyCertificateOutlined, AppstoreOutlined, GlobalOutlined } from '@ant-design/icons'
import useAuthStore from '../store/authStore'

export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const [mounted, setMounted] = useState(false)
  const { login } = useAuthStore()
  const navigate = useNavigate()
  const [form] = Form.useForm()

  useEffect(() => { setMounted(true) }, [])

  const onFinish = async (values) => {
    setLoading(true)
    const result = await login(values.email, values.motDePasse)
    setLoading(false)
    if (result.success) {
      message.success('Connexion réussie — Bienvenue !');
      navigate('/dashboard')
    }
    else message.error(result.message || 'Identifiants incorrects')
  }

  const DEMOS = [
    ['Chef de Service', 'chef.service@commerce-guelma.dz', 'Admin@2026', '#3b82f6'],
    ['Chef de Bureau', 'chef.bureau1@commerce-guelma.dz', 'Bureau@2026', '#f97316'],
    ['Chef de Brigade', 'chef.brigade1@commerce-guelma.dz', 'Brigade@2026', '#10b981'],
    ['Agent', 'agent1@commerce-guelma.dz', 'Agent@2026', '#8b5cf6'],
  ]

  return (
    <ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}>
      <div style={{
        minHeight: '100vh',
        background: '#020617',
        backgroundImage: `
        radial-gradient(circle at 10% 10%, rgba(30, 58, 138, 0.2) 0%, transparent 40%),
        radial-gradient(circle at 90% 90%, rgba(30, 58, 138, 0.2) 0%, transparent 40%),
        radial-gradient(circle at 50% 50%, rgba(15, 23, 42, 1) 0%, #020617 100%)
      `,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 20px',
        overflowX: 'hidden',
        color: '#fff',
        fontFamily: "'Inter', sans-serif",
        transition: 'all 1s ease-in-out',
        opacity: mounted ? 1 : 0
      }}>
        {/* Abstract Background Element */}
        <div style={{ position: 'absolute', top: '10%', left: '5%', width: 400, height: 400, background: 'rgba(59, 130, 246, 0.03)', borderRadius: '50%', filter: 'blur(80px)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: '10%', right: '5%', width: 500, height: 500, background: 'rgba(59, 130, 246, 0.03)', borderRadius: '50%', filter: 'blur(100px)', pointerEvents: 'none' }} />

        {/* Institutional Top Label */}
        <div style={{
          marginBottom: 50,
          textAlign: 'center',
          animation: 'fadeInDown 1s ease'
        }}>
          <h2 style={{
            fontSize: 14,
            fontWeight: 600,
            color: 'rgba(255,255,255,0.7)',
            letterSpacing: 4,
            margin: '0 0 8px',
            textTransform: 'uppercase'
          }}>
            République Algérienne Démocratique et Populaire
          </h2>
          <div style={{ height: 1, width: 80, background: 'linear-gradient(90deg, transparent, #2563eb, transparent)', margin: '0 auto' }} />
        </div>

        {/* Header Container with Integrated Logos */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 60,
          marginBottom: 50,
          maxWidth: 1100,
          width: '100%',
          animation: 'fadeIn 1.2s ease'
        }}>
          {/* Large Logo 1 */}
          <div style={{ textAlign: 'center' }}>
            <img
              src="/logo-algeria.png"
              alt="Algeria Emblem"
              style={{ width: 160, height: 160, objectFit: 'contain', filter: 'drop-shadow(0 10px 25px rgba(0,0,0,0.4))' }}
              onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
            />
            <div style={{ display: 'none', width: 160, height: 160, alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '50%' }}>
              <SafetyCertificateOutlined style={{ fontSize: 60, color: '#3b82f6' }} />
            </div>
          </div>

          <div style={{ textAlign: 'center', flex: 1 }}>
            <h1 style={{
              fontSize: 24,
              fontWeight: 800,
              color: '#fff',
              margin: '0 0 10px',
              letterSpacing: '0.5px',
              textShadow: '0 4px 12px rgba(0,0,0,0.3)',
              textTransform: 'uppercase'
            }}>
              Ministère du Commerce Intérieur et de la Régulation du Marché National
            </h1>
            <h2 style={{
              fontSize: 18,
              fontWeight: 700,
              color: '#3b82f6',
              margin: '0 0 5px',
              textTransform: 'uppercase'
            }}>
              Direction du Commerce de la Wilaya de Guelma
            </h2>
            <div style={{ height: 2, width: 120, background: '#2563eb', margin: '15px auto', borderRadius: 2 }} />
            <p style={{ fontSize: 15, color: 'rgba(255,255,255,0.6)', fontWeight: 500, letterSpacing: 1 }}>
              SYSTÈME DE CONTRÔLE ET DE RÉGULATION
            </p>
          </div>

          {/* Large Logo 2 */}
          <div style={{ textAlign: 'center' }}>
            <img
              src="/logo-ministere.png"
              alt="Ministry Logo"
              style={{ width: 180, height: 120, objectFit: 'contain', filter: 'drop-shadow(0 10px 25px rgba(0,0,0,0.4))' }}
              onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
            />
            <div style={{ display: 'none', width: 180, height: 120, alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}>
              <GlobalOutlined style={{ fontSize: 60, color: '#3b82f6' }} />
            </div>
          </div>
        </div>

        {/* Glassmorphism Login Card */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.04)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderRadius: 32,
          padding: '54px 44px',
          width: '100%',
          maxWidth: 500,
          boxShadow: '0 25px 80px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.1)',
          position: 'relative',
          animation: 'fadeInUp 1s ease',
          border: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <div style={{ textAlign: 'center', marginBottom: 44 }}>
            <div style={{
              width: 64, height: 64, borderRadius: 16,
              background: 'linear-gradient(225deg, #2563eb, #1e40af)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px', boxShadow: '0 10px 20px rgba(37,99,235,0.3)'
            }}>
              <LockOutlined style={{ fontSize: 30, color: '#fff' }} />
            </div>
            <h3 style={{ fontSize: 24, fontWeight: 800, color: '#fff', margin: '0 0 8px' }}>
              Authentification
            </h3>
            <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', margin: 0 }}>
              Veuillez saisir vos identifiants pour accéder au système
            </p>
          </div>

          <Form form={form} layout="vertical" onFinish={onFinish} size="large">
            <Form.Item
              name="email"
              label={<span style={{ fontWeight: 600, color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>Identifiant Professionnel (Email)</span>}
              rules={[{ required: true, message: "L'adresse e-mail est obligatoire" }]}
            >
              <Input
                prefix={<UserOutlined style={{ color: 'rgba(255,255,255,0.3)' }} />}
                placeholder="votre.nom@commerce-guelma.dz"
                style={{
                  borderRadius: 14,
                  height: 50,
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff'
                }}
              />
            </Form.Item>

            <Form.Item
              name="motDePasse"
              label={<span style={{ fontWeight: 600, color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>Mot de Passe Sécurisé</span>}
              rules={[{ required: true, message: "Le mot de passe est obligatoire" }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: 'rgba(255,255,255,0.3)' }} />}
                placeholder="••••••••••••"
                style={{
                  borderRadius: 14,
                  height: 50,
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff'
                }}
              />
            </Form.Item>

            <Button type="primary" htmlType="submit" loading={loading} block
              style={{
                height: 56,
                fontSize: 17,
                fontWeight: 700,
                borderRadius: 14,
                marginTop: 16,
                background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                border: 'none',
                boxShadow: '0 12px 24px rgba(37,99,235,0.3)',
                transition: 'all 0.3s'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              Se Connecter au Portail
            </Button>
          </Form>

          <Divider plain>
            <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: 600, letterSpacing: 1.5 }}>
              ACCÈS RAPIDE DÉMO
            </span>
          </Divider>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
            {DEMOS.map(([role, email, pwd, color]) => (
              <div key={role} onClick={() => form.setFieldsValue({ email, motDePasse: pwd })}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '12px',
                  borderRadius: 16,
                  cursor: 'pointer',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.05)',
                  transition: 'all 0.2s',
                  textAlign: 'center'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = color;
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                  e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#fff', marginBottom: 3 }}>{role}</span>
                <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Branding */}
        <footer style={{ marginTop: 60, textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 12, fontWeight: 500 }}>
          <p>© {new Date().getFullYear()} — Ministère du Commerce Intérieur et de la Régulation du Marché National</p>
          <p style={{ marginTop: 4 }}>Direction du Commerce de la Wilaya de Guelma — Tous droits réservés.</p>
        </footer>

        {/* Inline Styles for Animations */}
        <style>{`
        @keyframes fadeInDown {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .ant-form-item-label label { color: rgba(255,255,255,0.8) !important; }
        .ant-divider-horizontal { border-block-start-color: rgba(255,255,255,0.1) !important; }
        .ant-input-password-icon { color: rgba(255,255,255,0.3) !important; }
        .ant-input-affix-wrapper:hover, .ant-input-affix-wrapper-focused { border-color: #2563eb !important; }
      `}</style>
      </div>
    </ConfigProvider>
  )
}
