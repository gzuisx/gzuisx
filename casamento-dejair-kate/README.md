# Dejair & Kate · Renovação de votos

Site da renovação de votos de **Dejair & Kate** (25 anos de casamento), com confirmação de presença por **lista fechada** e painel para os noivos.

- **Sexta-feira, 26 de março de 2027, 15h30** (horário de Brasília)
- **Estância Lopes** — Estr. Nossa Sr.a do Pilar, 1867 — Vital Brasil, Mauá – SP
- Confirmação até **10/02/2027**

| Para quem | O quê |
| --- | --- |
| Convidados | Hero com a nova foto, contagem regressiva, convite, local com Google Maps/Waze/agenda, retratos, confirmação de presença e lista de presentes com Pix |
| Noivos | `/admin`: convites por família/grupo, acompanhantes, links individuais, envio pelo WhatsApp, importação/exportação CSV, confirmações em tempo real |

---

## ⚠️ Pendências antes de publicar

Estes dados **não estavam disponíveis** nos prints do site antigo (e o site antigo não pôde ser acessado daqui). Nada foi inventado — preencha em [`src/config/wedding.ts`](src/config/wedding.ts):

1. **Pix** (`gifts.pix`): chave, nome do titular e cidade. Sem isso, o botão "Presentear" avisa que os dados serão publicados em breve.
2. **Fotos originais**: a foto colorida da galeria foi recortada de um print. Substitua `public/fotos/dejair-kate-caminhando.jpg` pelo arquivo original e adicione outras fotos em `public/fotos/` (listando-as em `photos.gallery`).
3. **Opcional:** `story` (história do casal), `contact` (WhatsApp para quem não achar o convite) e `reception` (se houver local de recepção diferente).

---

## Como funciona a confirmação de presença (lista fechada)

```
Convidado ──► nome e sobrenome (ou link individual) ──► servidor valida no banco
          ◄── só as pessoas daquele convite ◄──────────────┘
          ──► marca quem vai / não vai ──► servidor confere CADA pessoa ──► grava com data/hora
```

- O convidado digita **nome e sobrenome** (sem acento e sem diferenciar maiúsculas; o primeiro nome e o último sobrenome precisam bater; quem foi cadastrado com um nome só, como "Raíssa", entra só com ele). Se dois convidados tiverem o mesmo nome, o site pede o nome do meio.
- **Código pessoal (estilo amigo secreto):** na primeira vez, a pessoa cria um código de 4 a 8 números. Só depois disso ela vê o convite. Nas próximas vezes, precisa do código. Os códigos ficam guardados só como hash; 6 erros seguidos bloqueiam por 15 minutos.
- **Cada um responde por si:** a pessoa vê todos os nomes do convite e a situação de cada um, mas só consegue alterar a própria presença (e vagas de acompanhante liberadas pelos noivos). O servidor recusa qualquer tentativa de alterar outra pessoa.
- **Aparelho ligado à pessoa:** depois do código, o celular fica ligado àquela pessoa por 180 dias e não consegue buscar outros nomes. Para outra pessoa usar o mesmo celular, a primeira entra com o código e toca em **Sair**.
- **Esqueceu o código, ou alguém pegou o nome de outra pessoa?** No painel, o cadeado 🔒 ao lado do nome zera o código; a pessoa cria outro na próxima vez.
- Cada convite também tem um **link individual** opcional com token longo (`https://site/#convite=...`). O token fica depois do `#`, então nunca chega aos logs do servidor, e some da barra de endereço assim que o site abre.
- O convidado **só vê as pessoas do próprio convite** e não consegue criar pessoas: vagas de acompanhante são liberadas pelos noivos no painel; o convidado só preenche o nome.
- Toda validação acontece **no servidor** (rotas `/api/rsvp/*`). O navegador nunca recebe a lista de convidados, e a sessão de confirmação é um cookie `HttpOnly` assinado que expira em 30 min.
- Respostas são por pessoa (sem duplicidade); reenviar **atualiza** a resposta. Tudo fica no histórico (`rsvp_events`) com data e hora.
- **Prazo:** depois de 10/02/2027, alterações são bloqueadas (os noivos ainda podem ajustar pelo painel).
- **Anti-robô:** limite de tentativas por IP (guardado só como hash), campo-isca invisível, atraso em erros e mensagens de erro genéricas.

## Segurança e LGPD

- Banco Postgres (Supabase) com **RLS ligado e sem políticas**: a API pública do Supabase não enxerga nenhuma tabela. Só o servidor acessa, via `DATABASE_URL`.
- Painel com senha em **scrypt**, sessão em cookie `HttpOnly`/`Secure`/`SameSite=Strict` (12 h), limite de tentativas de login e verificação de origem (CSRF) em toda alteração.
- Cabeçalhos de segurança (CSP, `X-Frame-Options`, HSTS etc.) e `noindex` para buscadores.
- O mapa do Google só carrega quando o convidado toca nele. Exportação CSV protegida contra fórmulas maliciosas no Excel.
- Página `/privacidade` explica quais dados são guardados e por quê.

---

## Publicação (Supabase + Vercel — gratuito)

### 1. Banco de dados (Supabase)
1. Crie um projeto em [supabase.com](https://supabase.com) (região **São Paulo**).
2. Abra **SQL Editor → New query**, cole o conteúdo de [`db/schema.sql`](db/schema.sql) e clique em **Run**.
3. Em **Project Settings → Database → Connection string**, copie a opção **Transaction pooler** (porta 6543). Essa é a `DATABASE_URL`.

### 2. Site (Vercel)
1. Em [vercel.com](https://vercel.com) → **Add New → Project** → importe este repositório.
2. Em **Root Directory**, escolha `casamento-dejair-kate`.
3. Em **Environment Variables**, cadastre `DATABASE_URL`, `SESSION_SECRET` e `NEXT_PUBLIC_SITE_URL` (veja [`.env.example`](.env.example)).
4. Clique em **Deploy**. Se trocar de domínio depois, atualize `NEXT_PUBLIC_SITE_URL`.

### 3. Acesso dos noivos
No seu computador, dentro desta pasta, com a `DATABASE_URL` de produção no `.env.local`:

```bash
npm install
npm run admin:create -- kate@exemplo.com     # pede a senha (mín. 10 caracteres)
npm run admin:create -- dejair@exemplo.com
```

Rodar de novo com o mesmo e-mail redefine a senha. Para remover um acesso: `delete from admin_users where email = '...'` no SQL Editor.

---

## Cadastrando convidados

**Pelo painel** (`/admin` → **+ Novo convite**): dê um nome ao convite ("Família Silva"), adicione cada pessoa e, se quiserem permitir acompanhante, clique em **Liberar vaga de acompanhante**. O link pessoal é gerado ao salvar.

**Por planilha** (`/admin` → **Importar CSV**): use o modelo [`docs/modelo-convidados.csv`](docs/modelo-convidados.csv). Uma linha por pessoa; linhas com o mesmo `convite` viram uma família.

| convite | nome | acompanhante | categoria | telefone | observacoes |
| --- | --- | --- | --- | --- | --- |
| Família Silva | João da Silva | não | Amigos | 11999999999 | |
| Família Silva | Maria da Silva | não | | | |
| Ana Souza | Ana Souza | não | Trabalho | | |
| Ana Souza | | sim | | | vaga de acompanhante |

No Excel/Google Planilhas: **Arquivo → Salvar como/Baixar → CSV**. Convites com nome já existente são ignorados (para não duplicar).

**Enviando os convites:** em cada convite, **Enviar no WhatsApp** abre a conversa com uma mensagem pronta contendo o link pessoal; **Copiar link** copia só o link.

**Acompanhando:** o painel atualiza sozinho a cada 15 s. Filtros por situação e grupo, busca por nome e **Exportar CSV** (abre no Excel com acentos corretos).

---

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local          # preencha DATABASE_URL e SESSION_SECRET
npm run db:setup -- --demo          # cria as tabelas + convites de exemplo
ADMIN_PASSWORD=senha-teste-123 npm run admin:create -- noivos@example.com
npm run dev                          # http://localhost:3000
```

Convites de demonstração: **Família Silva** (digite "João Silva", ou abra `/#convite=demo-silva-0000000000000000`) e **Ana Souza** (com vaga de acompanhante). Não rode `--demo` em produção.

Postgres local rápido: `docker run -p 5432:5432 -e POSTGRES_PASSWORD=dev postgres:16` → `DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres`.

### Testes

```bash
npm run lint && npm run typecheck
TEST_DATABASE_URL=postgres://...banco_de_teste npm test    # unitários + integração (APAGA os dados desse banco)
npm run build && npm start &                                # depois, em outro terminal:
npm i -D playwright && npx playwright install chromium
npm run test:e2e                                           # fluxo completo no navegador (usa os dados --demo)
```

Os testes cobrem: convite inexistente, nome fora do convite, tentativa de incluir 4ª pessoa ou pessoa de outro convite, respostas duplicadas/incompletas, troca de nome, acompanhante sem nome, prazo encerrado, sessão adulterada, CSRF, limite de tentativas, campo-isca, login do painel, importação/exportação CSV, Pix (CRC oficial do Banco Central) e ausência de rolagem horizontal em iPhone SE/13, Pixel 7 e iPad.

---

## Manutenção

| Quero mudar… | Onde |
| --- | --- |
| Textos, data, local, presentes, Pix, fotos | `src/config/wedding.ts` |
| Cores e fontes | `src/app/globals.css` (bloco `@theme`) |
| Seções da página | `src/components/site/*` (ordem em `src/app/page.tsx`) |
| Ilustrações botânicas (SVG) | `src/components/botanicals/botanicals.tsx` |
| Regras do RSVP | `src/lib/server/rsvp.ts` |
| Painel | `src/components/admin/*` e `src/lib/server/admin.ts` |
| Estrutura do banco | `db/schema.sql` |

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Postgres (Supabase) via `pg` · `jose` (sessões) · `zod` (validação) · `qrcode` (Pix) · `papaparse` (CSV) · fontes Fraunces, Figtree e Mrs Saint Delafield servidas pelo próprio site.

**Depois da festa:** exporte o CSV de lembrança e, se quiserem apagar os dados, rode `truncate invites cascade;` no SQL Editor.
