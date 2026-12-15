# Blendi · Gestão de Terrenos

Sistema de Novos Negócios da Blendi Empreendimentos: pipeline de terrenos, prospecção ativa e web, reciclagem, parceiros, CRM de corretores e mapa.

**Arquitetura (sem Skip):**

| Parte | Onde roda | Pasta |
|---|---|---|
| Telas (React + Vite) | Netlify | `src/` |
| Banco, login e anexos | Supabase (Postgres, Auth, Storage) | `supabase/migrations/` |
| Rotas de servidor | Netlify Functions | `netlify/functions/` |

## Primeira configuração

### 1. Supabase
1. Crie um projeto em supabase.com (região São Paulo).
2. Aplique os arquivos de `supabase/migrations/` **em ordem** no **SQL Editor**, ou rode `supabase db push` pela CLI.
3. Em **Authentication → Sign In / Providers**, desligue **Allow new users to sign up**. Os usuários são criados pelo administrador na tela **Usuários**.

### 2. Netlify
Em **Site configuration → Environment variables**, cadastre as variáveis abaixo. Os valores ficam em **Supabase → Project Settings → API**.

| Variável | Valor |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | chave `anon` / publishable |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | chave `service_role` (**secreta**) |

O build já está configurado no `netlify.toml`. Depois de cadastrar as variáveis, rode um novo deploy.

### 3. Dados do Skip
1. No painel do PocketBase do Skip, gere e baixe um backup em **Settings → Backups**. O arquivo é um `.zip`.
2. Descompacte o arquivo e rode:
   ```bash
   node scripts/importar-backup-skip.mjs <pasta-do-backup> --simular   # confere, sem gravar
   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/importar-backup-skip.mjs <pasta-do-backup>
   ```
   Os usuários continuam com a mesma senha. Os IDs dos registros e os anexos são preservados.

## Desenvolvimento

```bash
pnpm install
cp var_ambiente.example .env.local   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
pnpm dev
pnpm test
```

## Situação da migração do Skip

✓ **Já migrado:** banco, login, permissões, anexos, histórico de fases, descarte automático, promoção Prospecção Ativa → Pipeline, promoção Prospecção Web → Pipeline, exclusão de terreno e administração de usuários (criar, ativar/desativar, redefinir senha).

**Removido:** análise e busca com IA do Skip. A busca agora é por texto (título, endereço, cidade, corretor, descrição).

⚠ **Ainda em migração:** essas funções respondem "em migração" até serem portadas para Netlify Functions. A pasta `pocketbase/` guarda o código antigo como referência.
- Integração com Outlook (CRM)
- Varredura diária de anúncios (Prospecção Web)
- Alerta de inatividade por e-mail
- Auditoria de links

---
Uso interno. O conteúdo é da Blendi e não deve ser compartilhado fora da empresa sem autorização.
