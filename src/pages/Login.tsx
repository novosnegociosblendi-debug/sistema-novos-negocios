import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import { BlendiLogo } from '@/components/BlendiLogo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import pb from '@/lib/pocketbase/client'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('novosnegociosblendi@gmail.com')
  const [password, setPassword] = useState('Skip@Pass')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Entrar · Blendi Gestão de Terrenos'
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const authData = await pb.collection('users').authWithPassword(email, password)
      const record = authData.record as Record<string, unknown>
      if (record.ativo === false) {
        pb.authStore.clear()
        setError('Seu acesso está desativado pelo administrador do sistema.')
        return
      }
      const target = (location.state as { from?: string } | null)?.from || '/'
      navigate(target, { replace: true })
    } catch (err: unknown) {
      const errObj = err as { status?: number; response?: { message?: string } }
      if (errObj?.status === 403 || errObj?.response?.message?.includes('desativada')) {
        setError('Sua conta foi desativada pelo administrador.')
      } else {
        setError('E-mail ou senha inválidos. Confira os dados e tente novamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#1D3216] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-32 size-[500px] rounded-full bg-[#AEDB8C]/10" />
        <div className="absolute -bottom-48 -left-40 size-[560px] rounded-full border-[80px] border-[#5DB334]/10" />
        <div className="relative flex items-center gap-3">
          <div className="rounded-xl bg-white px-3.5 py-2 shadow-md">
            <BlendiLogo className="h-9 w-auto object-contain" />
          </div>
        </div>
        <div className="relative my-auto max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#AEDB8C]/30 bg-white/10 px-3 py-1.5 text-xs text-[#E4F4DA]">
            Pipeline inteligente de aquisições
          </div>
          <h1 className="text-5xl font-semibold leading-tight tracking-tight">
            Do primeiro contato ao contrato, tudo em um só lugar.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-[#E4F4DA]/80">
            Centralize oportunidades, qualifique terrenos e tome decisões imobiliárias com mais
            segurança.
          </p>
          <div className="mt-10 grid gap-4 text-sm text-[#E4F4DA]/90 sm:grid-cols-2">
            <p className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-[#AEDB8C]" /> Pipeline visual e colaborativo
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-[#AEDB8C]" /> Análises assistidas por IA
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-[#AEDB8C]" /> Histórico de cada oportunidade
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-[#AEDB8C]" /> Recebimento externo seguro
            </p>
          </div>
        </div>
        <p className="relative text-xs text-[#E4F4DA]/50">
          © 2026 Blendi Empreendimentos. Uso interno.
        </p>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-center rounded-xl border border-slate-200 bg-white p-3 shadow-xs lg:hidden">
            <BlendiLogo className="h-10 w-auto object-contain" />
          </div>
          <div className="mb-8 hidden lg:block">
            <BlendiLogo className="h-11 w-auto object-contain" />
          </div>
          <p className="text-sm font-semibold text-[#4A9828]">BEM-VINDO DE VOLTA</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Acesse sua conta
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Entre com suas credenciais para acessar o pipeline de novos negócios.
          </p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail corporativo</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-12 pr-11"
                  required
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <Button
              className="h-12 w-full bg-[#5DB334] font-semibold text-white hover:bg-[#4E9D2A] shadow-sm"
              disabled={loading}
            >
              {loading ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}Entrar no workspace{' '}
              <ArrowRight className="ml-2 size-4" />
            </Button>
          </form>
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-500">
            <strong className="text-slate-700">Acesso de demonstração:</strong> as credenciais já
            estão preenchidas para facilitar a avaliação da plataforma.
          </div>
        </div>
      </section>
    </div>
  )
}
