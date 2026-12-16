import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Layout from '@/components/Layout'
import pb from '@/lib/pocketbase/client'
import Index from '@/pages/Index'
import Login from '@/pages/Login'
import NotFound from '@/pages/NotFound'
import Operations from '@/pages/Operations'
import EstudoMercado from '@/pages/EstudoMercado'
import Publico from '@/pages/Publico'
import BlendiTerrenos from '@/pages/BlendiTerrenos'
import ProspeccaoWeb from '@/pages/ProspeccaoWeb'
import ProspeccaoAtiva from '@/pages/ProspeccaoAtiva'
import Reciclagem from '@/pages/Reciclagem'
import Parceiros from '@/pages/Parceiros'
import CrmCorretores from '@/pages/CrmCorretores'
import Usuarios from '@/pages/Usuarios'
import { isCurrentUserAdmin } from '@/services/usuarios'
import { Toaster } from '@/components/ui/toaster'
import ArquivoRedirect from '@/pages/ArquivoRedirect'

function ProtectedLayout() {
  const location = useLocation()
  const [authenticated, setAuthenticated] = useState(pb.authStore.isValid)

  useEffect(() => pb.authStore.onChange(() => setAuthenticated(pb.authStore.isValid)), [])

  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return (
    <Layout>
      <Outlet />
    </Layout>
  )
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const isAdmin = isCurrentUserAdmin()
  if (!isAdmin) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/arquivo/:tabela/:id/:nome" element={<ArquivoRedirect />} />
        <Route path="/publico" element={<Publico />} />
        <Route path="/public/recebimento" element={<Publico />} />
        <Route element={<ProtectedLayout />}>
          <Route path="/" element={<Index />} />
          <Route path="/prospeccao-ativa" element={<ProspeccaoAtiva />} />
          <Route path="/prospeccao-web" element={<ProspeccaoWeb />} />
          <Route path="/reciclagem" element={<Reciclagem />} />
          <Route path="/blendi-terrenos" element={<BlendiTerrenos />} />
          <Route path="/relatorios" element={<Operations page="relatorios" />} />
          <Route path="/banco" element={<Operations page="banco" />} />
          <Route path="/inteligencia-mercado" element={<EstudoMercado />} />
          <Route path="/estudo-mercado" element={<Navigate to="/inteligencia-mercado" replace />} />
          <Route path="/crm-corretores" element={<CrmCorretores />} />
          <Route path="/parceiros" element={<Parceiros />} />
          <Route
            path="/usuarios"
            element={
              <AdminRoute>
                <Usuarios />
              </AdminRoute>
            }
          />
          <Route path="/configuracoes" element={<Operations page="configuracoes" />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  )
}
