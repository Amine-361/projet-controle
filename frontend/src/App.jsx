import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import useAuthStore from './store/authStore'
import MainLayout from './components/MainLayout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import BureauxPage from './pages/BureauxPage'
import BrigadesPage from './pages/BrigadesPage'
import AgentsPage from './pages/AgentsPage'
import ZonesPage from './pages/ZonesPage'
import CommercantsPage from './pages/CommercantsPage'
import { MissionsPage, ViolationsPage, FichesActivitePage, RecommandationsPage, PlansControlePage, StatistiquesPage, UtilisateursPage, JournalPage } from './pages/OtherPages'
import ProfilePage from './pages/ProfilePage'

function ProtectedRoute({ children, roles }) {
  const { user, token } = useAuthStore()
  if (!token || !user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}
function PublicRoute({ children }) {
  const { token } = useAuthStore()
  if (token) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="bureaux" element={<ProtectedRoute roles={['CHEF_SERVICE']}><BureauxPage /></ProtectedRoute>} />
        <Route path="utilisateurs" element={<ProtectedRoute roles={['CHEF_SERVICE']}><UtilisateursPage /></ProtectedRoute>} />
        <Route path="brigades" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU']}><BrigadesPage /></ProtectedRoute>} />
        <Route path="zones" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU']}><ZonesPage /></ProtectedRoute>} />
        <Route path="missions" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU', 'CHEF_BRIGADE']}><MissionsPage /></ProtectedRoute>} />
        <Route path="plans" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU']}><PlansControlePage /></ProtectedRoute>} />
        <Route path="recommandations" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU']}><RecommandationsPage /></ProtectedRoute>} />
        <Route path="statistiques" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU']}><StatistiquesPage /></ProtectedRoute>} />
        <Route path="agents" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BRIGADE']}><AgentsPage /></ProtectedRoute>} />
        <Route path="commercants" element={<CommercantsPage />} />
        <Route path="activites" element={<FichesActivitePage />} />
        <Route path="violations" element={<ViolationsPage />} />
        <Route path="journal" element={<ProtectedRoute roles={['CHEF_SERVICE', 'CHEF_BUREAU']}><JournalPage /></ProtectedRoute>} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}