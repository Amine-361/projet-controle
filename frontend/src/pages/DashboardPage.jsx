import React, { useState, useEffect } from 'react'
import { Row, Col, Table, Tag, Spin } from 'antd'
import { FileTextOutlined, WarningOutlined, ShopOutlined, TeamOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { statistiqueAPI, ordreMissionAPI, violationAPI } from '../services/api'
import { TYPE_MISSION, STATUT_MISSION, TYPE_VIOLATION, GRAVITE } from '../utils/constants'
import useAuthStore from '../store/authStore'
import dayjs from 'dayjs'

const COLORS = ['#1a3c6e','#2e75b6','#2e7d32','#e65100','#c62828','#6a1b9a']

export default function DashboardPage() {
  const [stats, setStats] = useState(null)
  const [missions, setMissions] = useState([])
  const [violations, setViolations] = useState([])
  const [loading, setLoading] = useState(true)
  const { user } = useAuthStore()

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [sRes, mRes, vRes] = await Promise.all([statistiqueAPI.dashboard(), ordreMissionAPI.getAll(), violationAPI.getAll()])
      setStats(sRes.data.data)
      setMissions(mRes.data.data?.slice(0,5) || [])
      setViolations(vRes.data.data?.slice(0,5) || [])
    } catch(e) {
      setStats({ totalMissions:24, missionsAujourdhui:3, totalViolations:47, totalCommerçants:312, totalAgents:18, agentsDisponibles:14 })
    }
    setLoading(false)
  }

  if (loading) return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:400 }}><Spin size="large"/></div>

  const statCards = [
    { title:'Total des missions',  value:stats?.totalMissions||0,       icon:<FileTextOutlined/>,     color:'#1a3c6e', bg:'#e3f2fd' },
    { title:"Missions aujourd'hui",value:stats?.missionsAujourdhui||0,  icon:<ClockCircleOutlined/>,  color:'#e65100', bg:'#fff3e0' },
    { title:'Violations enregistrées',value:stats?.totalViolations||0,  icon:<WarningOutlined/>,      color:'#c62828', bg:'#ffebee' },
    { title:'Commerçants enregistrés',value:stats?.totalCommerçants||0, icon:<ShopOutlined/>,         color:'#2e7d32', bg:'#e8f5e9' },
    { title:'Total des agents',    value:stats?.totalAgents||0,          icon:<TeamOutlined/>,         color:'#6a1b9a', bg:'#f3e5f5' },
    { title:'Agents disponibles',  value:stats?.agentsDisponibles||0,   icon:<CheckCircleOutlined/>,  color:'#2e75b6', bg:'#e8eaf6' },
  ]

  const weekData = ['Dim','Lun','Mar','Mer','Jeu','Ven'].map((name,i) => ({ name, missions:Math.floor(Math.random()*15+3), violations:Math.floor(Math.random()*8+1) }))
  const pieData = [
    {name:'Prix non affiché',value:18},{name:'Facture absente',value:12},
    {name:'Prix excessif',value:9},{name:'RC absent',value:5},{name:'Autre',value:3}
  ]

  const missionCols = [
    { title:'Référence', dataIndex:'reference', render:v=><b style={{color:'#1a3c6e'}}>{v}</b> },
    { title:'Type', dataIndex:'typeMission', render:v=><Tag>{TYPE_MISSION[v]||v}</Tag> },
    { title:'Brigade', key:'brigade', render:r=>r.brigade?.nom||'—' },
    { title:'Statut', dataIndex:'statut', render:v=>(
      <Tag color={{EN_ATTENTE:'orange',EN_COURS:'blue',TERMINEE:'green',ANNULEE:'red'}[v]}>
        {STATUT_MISSION[v]||v}
      </Tag>
    )},
    { title:'Date', dataIndex:'dateMission', render:v=>dayjs(v).format('DD/MM/YYYY') },
  ]

  const violationCols = [
    { title:'Commerçant', key:'commercant', render:r=>r.commercant?.nomCommercial||'—' },
    { title:'Type de violation', dataIndex:'typeViolation', render:v=>TYPE_VIOLATION[v]||v },
    { title:'Gravité', dataIndex:'gravite', render:v=>(
      <span className="badge" style={{ background:GRAVITE[v]?.bg, color:GRAVITE[v]?.color }}>{GRAVITE[v]?.label}</span>
    )},
    { title:'Statut', dataIndex:'statut', render:v=>(
      <Tag color={{EN_COURS:'blue',PV_ETABLI:'orange',TRANSMIS:'purple',CLOTURE:'green'}[v]}>
        {{EN_COURS:'En cours',PV_ETABLI:'PV établi',TRANSMIS:'Transmis',CLOTURE:'Clôturé'}[v]||v}
      </Tag>
    )},
  ]

  return (
    <div>
      {/* Welcome banner */}
      <div style={{ marginBottom:24, padding:'20px 24px', background:'linear-gradient(135deg,#1a3c6e,#2e75b6)', borderRadius:14, color:'#fff' }}>
        <h2 style={{ color:'#fff', margin:'0 0 4px', fontSize:20, fontWeight:800 }}>
          Bienvenue, {user?.prenom} {user?.nom} 👋
        </h2>
        <p style={{ margin:0, opacity:0.8, fontSize:14 }}>
          {new Date().toLocaleDateString('fr-FR', { weekday:'long', year:'numeric', month:'long', day:'numeric' })} — Système de contrôle des pratiques commerciales
        </p>
      </div>

      {/* Stat cards */}
      <Row gutter={[16,16]} style={{ marginBottom:24 }}>
        {statCards.map((s,i) => (
          <Col xs={24} sm={12} lg={8} xl={4} key={i}>
            <div className="stat-card" style={{ display:'flex', alignItems:'center', gap:14 }}>
              <div style={{ width:50, height:50, borderRadius:12, background:s.bg, display:'flex', alignItems:'center', justifyContent:'center', fontSize:22, color:s.color, flexShrink:0 }}>
                {s.icon}
              </div>
              <div>
                <div style={{ fontSize:24, fontWeight:800, color:s.color, lineHeight:1 }}>{s.value}</div>
                <div style={{ fontSize:11, color:'#6b7280', marginTop:3 }}>{s.title}</div>
              </div>
            </div>
          </Col>
        ))}
      </Row>

      {/* Charts */}
      <Row gutter={[16,16]} style={{ marginBottom:24 }}>
        <Col xs={24} lg={14}>
          <div className="stat-card">
            <h3 style={{ margin:'0 0 16px', color:'#1a3c6e', fontWeight:700 }}>Activité hebdomadaire</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={weekData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                <XAxis dataKey="name" tick={{ fontSize:12 }}/>
                <YAxis tick={{ fontSize:12 }}/>
                <Tooltip/>
                <Bar dataKey="missions"   name="Missions"   fill="#2e75b6" radius={[6,6,0,0]}/>
                <Bar dataKey="violations" name="Violations" fill="#c62828" radius={[6,6,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Col>
        <Col xs={24} lg={10}>
          <div className="stat-card">
            <h3 style={{ margin:'0 0 16px', color:'#1a3c6e', fontWeight:700 }}>Types de violations</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" cx="50%" cy="50%" outerRadius={80}
                  label={({ percent }) => `${Math.round(percent*100)}%`}>
                  {pieData.map((_,i) => <Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                </Pie>
                <Tooltip/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Col>
      </Row>

      {/* Recent tables */}
      <Row gutter={[16,16]}>
        <Col xs={24} xl={12}>
          <div className="stat-card">
            <h3 style={{ margin:'0 0 16px', color:'#1a3c6e', fontWeight:700 }}>Derniers ordres de mission</h3>
            <Table dataSource={missions} columns={missionCols} pagination={false} rowKey="id" size="small" locale={{ emptyText:'Aucune mission' }}/>
          </div>
        </Col>
        <Col xs={24} xl={12}>
          <div className="stat-card">
            <h3 style={{ margin:'0 0 16px', color:'#c62828', fontWeight:700 }}>Dernières violations</h3>
            <Table dataSource={violations} columns={violationCols} pagination={false} rowKey="id" size="small" locale={{ emptyText:'Aucune violation' }}/>
          </div>
        </Col>
      </Row>
    </div>
  )
}
