import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  LandPlot,
  Loader2,
  LockKeyhole,
  MapPin,
  Paperclip,
  ShieldCheck,
  UploadCloud,
  UserRound,
} from 'lucide-react'
import { BlendiLogo } from '@/components/BlendiLogo'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { criarTerreno, enviarDocumentos } from '@/services/terrenos'

const initial = {
  corretor_nome: '',
  corretor_empresa: '',
  corretor_email: '',
  telefone: '',
  titulo: '',
  endereco: '',
  cidade: '',
  estado: 'PR',
  area_parana: 'Sim',
  area_m2: '',
  preco: '',
  condicao_negociacao: '',
  topografia: '',
  descricao: '',
}

export default function Publico() {
  const [form, setForm] = useState(initial)
  const [files, setFiles] = useState<File[]>([])
  const [accepted, setAccepted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [successId, setSuccessId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Envio de Oportunidade · Blendi Gestão de Terrenos'
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const terreno = await criarTerreno({
        ...form,
        area_parana: form.area_parana === 'Sim',
        area_m2: Number(form.area_m2),
        preco: Number(form.preco),
        fase: 'Recebimento',
        prioridade: 'Média',
        origem_lead: 'Formulário público',
      })
      if (files.length) await enviarDocumentos(terreno.id, files)
      setSuccessId(terreno.id.toUpperCase())
    } catch {
      setError(
        'Não foi possível enviar sua oportunidade. Verifique os dados e tente novamente em instantes.',
      )
    } finally {
      setLoading(false)
    }
  }

  if (successId)
    return (
      <div className="min-h-screen bg-white">
        <PublicHeader />
        <main className="mx-auto flex min-h-[calc(100vh-80px)] max-w-2xl items-center px-5 py-12">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto grid size-20 place-items-center rounded-full bg-[#F2F9ED]">
              <CheckCircle2 className="size-10 text-[#5DB334]" />
            </div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[.18em] text-[#3A7822]">
              Envio confirmado
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
              Obrigado pela oportunidade!
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-500">
              Nossa equipe de Novos Negócios recebeu os dados e fará a avaliação inicial. Entraremos
              em contato pelos canais informados.
            </p>
            <div className="mx-auto mt-7 max-w-sm rounded-xl border border-dashed border-[#CBE9B6] bg-[#F2F9ED]/60 p-4">
              <p className="text-xs text-slate-500">Número de referência</p>
              <p className="mt-1 font-mono text-lg font-bold tracking-wider text-[#2E5E1D]">
                {successId}
              </p>
            </div>
            <Button
              variant="outline"
              className="mt-8"
              onClick={() => {
                setSuccessId('')
                setForm(initial)
                setFiles([])
                setAccepted(false)
              }}
            >
              Enviar outro terreno
            </Button>
          </div>
        </main>
      </div>
    )

  return (
    <div className="min-h-screen bg-white">
      <PublicHeader />
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-5 py-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#4A9828]">Formulário de recebimento</span>
            <span className="text-slate-400">Leva aproximadamente 5 minutos</span>
          </div>
          <Progress value={35} className="mt-3 h-1.5 bg-slate-100" />
        </div>
      </div>
      <main className="mx-auto max-w-5xl px-5 py-9 sm:py-12">
        <div className="mb-8 max-w-2xl">
          <BadgeLine />
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Venda seu terreno para a Blendi
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-500">
            Conte-nos sobre a sua oportunidade. As informações abaixo serão analisadas com
            confidencialidade pela nossa equipe de Novos Negócios.
          </p>
        </div>
        <form onSubmit={submit} className="grid gap-7 lg:grid-cols-[1fr_280px]">
          <div className="space-y-6">
            <FormCard
              icon={UserRound}
              number="01"
              title="Seus dados"
              description="Como nossa equipe poderá falar com você."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Nome completo" required>
                  <Input
                    className="h-11"
                    placeholder="Digite seu nome"
                    required
                    value={form.corretor_nome}
                    onChange={(e) => setForm({ ...form, corretor_nome: e.target.value })}
                  />
                </Field>
                <Field label="Empresa / Imobiliária">
                  <Input
                    className="h-11"
                    placeholder="Nome da empresa (opcional)"
                    value={form.corretor_empresa}
                    onChange={(e) => setForm({ ...form, corretor_empresa: e.target.value })}
                  />
                </Field>
                <Field label="E-mail" required>
                  <Input
                    className="h-11"
                    type="email"
                    placeholder="seu@email.com.br"
                    required
                    value={form.corretor_email}
                    onChange={(e) => setForm({ ...form, corretor_email: e.target.value })}
                  />
                </Field>
                <Field label="Telefone / WhatsApp" required>
                  <Input
                    className="h-11"
                    placeholder="(00) 00000-0000"
                    required
                    value={form.telefone}
                    onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                  />
                </Field>
              </div>
            </FormCard>

            <FormCard
              icon={MapPin}
              number="02"
              title="Localização"
              description="Onde está o terreno oferecido."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Nome ou referência do terreno" required className="sm:col-span-2">
                  <Input
                    className="h-11"
                    placeholder="Ex.: Terreno da Av. das Torres"
                    required
                    value={form.titulo}
                    onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  />
                </Field>
                <Field label="Endereço completo" required className="sm:col-span-2">
                  <Input
                    className="h-11"
                    placeholder="Rua, número, bairro e complemento"
                    required
                    value={form.endereco}
                    onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                  />
                </Field>
                <Field label="Cidade" required>
                  <Input
                    className="h-11"
                    placeholder="Município"
                    required
                    value={form.cidade}
                    onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                  />
                </Field>
                <Field label="Estado" required>
                  <Input
                    className="h-11"
                    maxLength={2}
                    required
                    value={form.estado}
                    onChange={(e) => setForm({ ...form, estado: e.target.value.toUpperCase() })}
                  />
                </Field>
                <Field label="Área localizada no Paraná?" className="sm:col-span-2">
                  <RadioGroup
                    value={form.area_parana}
                    onValueChange={(value) => setForm({ ...form, area_parana: value })}
                    className="flex gap-6"
                  >
                    <RadioItem value="Sim" />
                    <RadioItem value="Não" />
                  </RadioGroup>
                </Field>
              </div>
            </FormCard>

            <FormCard
              icon={LandPlot}
              number="03"
              title="Dados do terreno"
              description="Dimensões e expectativa comercial."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Área total (m²)" required>
                  <Input
                    className="h-11"
                    type="number"
                    min="1"
                    placeholder="Ex.: 10.000"
                    required
                    value={form.area_m2}
                    onChange={(e) => setForm({ ...form, area_m2: e.target.value })}
                  />
                </Field>
                <Field label="Valor pedido (R$)" required>
                  <Input
                    className="h-11"
                    type="number"
                    min="0"
                    placeholder="Ex.: 1.200.000"
                    required
                    value={form.preco}
                    onChange={(e) => setForm({ ...form, preco: e.target.value })}
                  />
                </Field>
                <Field label="Condição de negociação" required className="sm:col-span-2">
                  <Textarea
                    className="min-h-24"
                    placeholder="À vista, parcelamento, permuta física ou financeira..."
                    required
                    value={form.condicao_negociacao}
                    onChange={(e) => setForm({ ...form, condicao_negociacao: e.target.value })}
                  />
                </Field>
                <Field label="Topografia">
                  <Textarea
                    className="min-h-24"
                    placeholder="Plano, aclive, declive ou outras características..."
                    value={form.topografia}
                    onChange={(e) => setForm({ ...form, topografia: e.target.value })}
                  />
                </Field>
                <Field label="Informações adicionais">
                  <Textarea
                    className="min-h-24"
                    placeholder="Zoneamento, testada, infraestrutura, entorno..."
                    value={form.descricao}
                    onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  />
                </Field>
              </div>
            </FormCard>

            <FormCard
              icon={Paperclip}
              number="04"
              title="Fotos e documentos"
              description="Ajude nossa equipe a conhecer melhor a área. (Opcional)"
            >
              <label className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-5 py-9 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/30">
                <input
                  className="sr-only"
                  type="file"
                  multiple
                  accept="image/*,.pdf,.kmz,.kml"
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                />
                <div className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                  <UploadCloud className="size-6" />
                </div>
                <p className="mt-4 text-sm font-semibold text-slate-800">
                  Clique para selecionar ou arraste arquivos
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Fotos, matrícula, Guia Amarela, PDF, KMZ ou KML • até 20 MB
                </p>
              </label>
              {files.length > 0 && (
                <div className="mt-3 space-y-2">
                  {files.map((file) => (
                    <div
                      key={`${file.name}-${file.size}`}
                      className="flex items-center gap-3 rounded-lg border bg-slate-50 p-3"
                    >
                      <FileText className="size-4 text-emerald-700" />
                      <span className="min-w-0 flex-1 truncate text-xs text-slate-600">
                        {file.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {(file.size / 1024 / 1024).toFixed(1)} MB
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </FormCard>

            <div className="rounded-xl border bg-white p-5">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="privacy"
                  className="mt-0.5"
                  checked={accepted}
                  onCheckedChange={(value) => setAccepted(value === true)}
                />
                <Label htmlFor="privacy" className="text-xs font-normal leading-5 text-slate-500">
                  Declaro que tenho autorização para compartilhar os dados deste terreno e concordo
                  que a Blendi Empreendimentos entre em contato para avaliar a oportunidade. As
                  informações serão tratadas conforme nossa política de privacidade.
                </Label>
              </div>
            </div>
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}
            <Button
              type="submit"
              className="h-12 w-full bg-[#5DB334] text-sm font-semibold text-white hover:bg-[#4E9D2A] shadow-sm sm:w-auto sm:min-w-60"
              disabled={!accepted || loading}
            >
              {loading ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              {loading ? 'Enviando oportunidade...' : 'Enviar terreno para análise'}
              {!loading && <ArrowRight className="ml-2 size-4" />}
            </Button>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl border border-[#CBE9B6] bg-[#F2F9ED]/70 p-5">
              <div className="grid size-10 place-items-center rounded-lg bg-[#5DB334] text-white">
                <ShieldCheck className="size-5" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-[#264E1A]">
                Seus dados estão seguros
              </h3>
              <p className="mt-2 text-xs leading-5 text-[#2E5E1D]/80">
                As informações são usadas apenas para análise imobiliária e ficam disponíveis à
                equipe responsável.
              </p>
            </div>
            <div className="rounded-xl border bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-800">O que acontece depois?</h3>
              <ol className="mt-4 space-y-4">
                {[
                  'Recebemos e revisamos os dados',
                  'Avaliamos localização e viabilidade',
                  'Nossa equipe entra em contato',
                ].map((text, index) => (
                  <li key={text} className="flex gap-3 text-xs leading-5 text-slate-500">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                      {index + 1}
                    </span>
                    {text}
                  </li>
                ))}
              </ol>
              <Separator className="my-5" />
              <p className="flex items-center gap-2 text-[11px] text-slate-400">
                <LockKeyhole className="size-3.5" /> Ambiente seguro e confidencial
              </p>
            </div>
            <p className="px-2 text-center text-[11px] leading-5 text-slate-400">
              O envio não representa compromisso de aquisição. Cada oportunidade passa por análise
              técnica e comercial.
            </p>
          </aside>
        </form>
      </main>
      <footer className="mt-8 border-t bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-slate-400 sm:flex-row">
          <span>© 2026 Blendi Empreendimentos</span>
          <span>Novos Negócios • Gestão de Terrenos</span>
        </div>
      </footer>
    </div>
  )
}

function PublicHeader() {
  return (
    <header className="h-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-full max-w-5xl items-center px-5">
        <div className="flex items-center gap-3">
          <BlendiLogo className="h-10 w-auto object-contain" />
          <div className="hidden h-6 w-px bg-slate-200 sm:block" />
          <p className="hidden text-xs font-semibold text-slate-600 sm:block">Novos Negócios</p>
        </div>
        <Link
          to="/login"
          className="ml-auto flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-[#5DB334]"
        >
          <ArrowLeft className="size-3.5" /> Acesso da equipe
        </Link>
      </div>
    </header>
  )
}
function BadgeLine() {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-[#CBE9B6] bg-[#F2F9ED] px-3 py-1.5 text-xs font-medium text-[#2E5E1D]">
      <LandPlot className="size-3.5 text-[#5DB334]" /> Cadastro de oportunidade imobiliária
    </div>
  )
}
function FormCard({
  icon: Icon,
  number,
  title,
  description,
  children,
}: {
  icon: typeof UserRound
  number: string
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center gap-4 border-b border-slate-100 bg-slate-50/40 px-5 py-4 sm:px-7">
        <div className="grid size-10 place-items-center rounded-xl bg-[#F2F9ED] text-[#4A9828]">
          <Icon className="size-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider text-[#4A9828]">{number}</span>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">{description}</p>
        </div>
      </div>
      <div className="p-5 sm:p-7">{children}</div>
    </section>
  )
}
function Field({
  label,
  required,
  className,
  children,
}: {
  label: string
  required?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className}>
      <Label className="mb-2 block text-xs font-semibold text-slate-600">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </Label>
      {children}
    </div>
  )
}
function RadioItem({ value }: { value: string }) {
  return (
    <div className="flex items-center gap-2">
      <RadioGroupItem id={`public-${value}`} value={value} />
      <Label htmlFor={`public-${value}`} className="font-normal text-slate-600">
        {value}
      </Label>
    </div>
  )
}
