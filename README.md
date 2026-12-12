# cocotas vip

App de relacionamento (estilo Tinder) feito com Next.js 16 + React 19.
**Backend: Firebase** (Authentication + Cloud Firestore).

## Rodando localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000 — sem sessão o app redireciona para `/login`.

Antes de rodar, crie o `.env.local` (baseado em `.env.example`):

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

Os valores estão no Console do Firebase → Configurações do projeto → Seus apps → Web
(projeto `agenda-8409c`).

## Firebase

- Projeto: `agenda-8409c` (Firestore em `southamerica-east1`, plano Spark).
- Login por **e-mail e senha** habilitado no Authentication.
- Regras do Firestore versionadas em `firestore.rules`.

Publicar as regras depois de alterá-las:

```bash
npx firebase-tools deploy --only firestore:rules --project agenda-8409c
```

### Coleções

| Coleção | Documento | Campos |
|---|---|---|
| `profiles` | `{uid}` (id = uid do Auth) | `full_name`, `age`, `city`, `bio`, `thumb`, `photo_count`, `gender`, `orientation`, `preference`, `hide_age`, `hide_city`, `sign`, `education`, `family`, `communication`, `love_language`, `musical_style`, `pets`, `drink`, `smoke`, `exercise`, `social`, `interests`, `intention`, `distance`, `created_at`, `updated_at` |
| `profiles/{uid}/photos` | `0`..`5` | `order`, `data` (foto grande ~90 KB), `updated_at` |
| `purchases` | auto | `uid`, `sku`, `kind`, `level`, `hours`, `amount_cents`, `features`, `status`, `expires_at`, `mp_payment_id` |
| `swipes` | `{swiperId}_{swipedId}` | `swiperId`, `swipedId`, `direction` (`right`/`left`), `created_at` |
| `matches` | uids ordenados `{uidA}_{uidB}` | `users[]`, `created_at`, `last_message`, `last_message_at` |
| `matches/{id}/messages` | auto | `senderId`, `content`, `created_at` (previsto para o chat) |

Ids determinísticos evitam curtidas e matches duplicados.

### Fotos

O Storage do Firebase exige o plano Blaze, então as fotos ficam no próprio
Firestore, em dois níveis:

- `profiles/{uid}/photos/{0..5}` — a foto grande (640 px, ~88 KB de base64).
- `profiles/{uid}.thumb` — uma miniatura (480 px, ~20–45 KB) que é **a única
  imagem baixada pelo deck, pelas curtidas e pelo match**.

Isso importa porque cada card lido custava o documento inteiro: com 6 fotos
dentro do perfil, um deck de 50 cards baixava ~26 MB. Com a miniatura, o mesmo
deck custa ~1,5 MB — a cota gratuita de 10 GiB/mês cobre centenas de milhares
de cards em vez de 19 mil. A foto grande só é baixada na edição do próprio
perfil. Perfis antigos com o campo `images` ainda são lidos por compatibilidade
(`profileImage` em `lib/data.ts`).

## Código

```
lib/firebase.ts   inicialização do app (Auth + Firestore)
lib/auth.ts       login, cadastro, logout e mensagens de erro em pt-BR
lib/data.ts       consultas/gravações: perfis, swipes, matches
lib/image.ts      compressão das fotos antes de salvar
lib/types.ts      tipos dos documentos
lib/firebase-admin.ts  Admin SDK (só servidor) — credita compras
lib/billing/plans.ts   catálogo de planos e cálculo de destaque
lib/billing/credit.ts  efeito do pagamento (idempotente)
lib/billing/client.ts  checkout Pix no cliente
app/api/billing/checkout  cria a cobrança Pix no Mercado Pago
app/api/billing/webhook   confirma o pagamento e libera o plano
components/AuthProvider.tsx  sessão do Firebase Auth no cliente
components/AuthGate.tsx      proteção de rotas (substitui o middleware)
components/PixCheckout.tsx   modal com QR Code / copia e cola
app/                         telas: deck, curtidas, chat (mock), perfil, planos, login
```

A proteção de rotas é feita no cliente porque a sessão do Firebase Auth fica no
navegador; a autorização real dos dados está em `firestore.rules`.

## Monetização

O modelo é o do Fatal Model adaptado para app de relacionamento: **o usuário
paga por visibilidade, não o visitante**. A ordem do deck vem do plano
(`lib/billing/plans.ts` → `rankScore`), sem sistema de pontos.

| Produto | Benefício | Duração | Preço |
|---|---|---|---|
| Diamante | selo + aparece acima de quem não tem plano | 30 dias | R$ 9,90 |
| Top | selo, acima do Diamante e vê quem te curtiu | 30 dias | R$ 19,90 |
| Super Top | tudo do Top + prioridade máxima no deck | 30 dias | R$ 39,90 |
| Subir Agora 1h / 3h / 5h | topo do deck da cidade | 1, 3 ou 5 horas | R$ 4,90 / 11,90 / 17,90 |
| Ver quem me curtiu | desbloqueia as curtidas recebidas | 30 dias | R$ 12,90 |

Quem manda na ordem: impulsionamento ativo na frente de tudo, depois o nível do
plano (Super Top > Top > Diamante > sem plano). Não existe saldo nem pontuação —
expirar é só a data (`plan_until` / `boost_until`) passar, e o cálculo acontece
na leitura, sem cron. "Telefone na listagem" também não existe: contato só
depois do match.

### Fluxo do pagamento

1. `POST /api/billing/checkout` (com o ID token do usuário) cria a compra
   `purchases/{id}` com o preço lido do catálogo e gera a cobrança Pix no
   Mercado Pago (Payments API). O QR volta para o modal.
2. O Mercado Pago chama `POST /api/billing/webhook`; o servidor **consulta o
   pagamento na API do MP** (nunca confia no corpo) e, se estiver `approved`,
   chama `creditPurchase`.
3. `creditPurchase` marca a compra como paga e recalcula os direitos do perfil
   com o Admin SDK: `plan_level`, `plan_name`, `plan_until`, `boost_name`,
   `boost_until`,
   `features`. É idempotente (mesma compra não credita duas vezes).
4. As regras do Firestore deixam o cliente escrever o perfil **exceto** esses
   campos — só o servidor mexe neles.

### Colocar em produção

- Ativar as credenciais de produção do app no painel do Mercado Pago
  (app 3709620851626417) e trocar `MP_ACCESS_TOKEN`.
- `APP_URL` precisa ser um domínio **https** público, senão o MP recusa o
  `notification_url` e o Pix não é confirmado automaticamente.
- As variáveis ficam só no servidor (`.env.local` / Vercel); nenhuma delas é
  `NEXT_PUBLIC_`.

## Scripts

```bash
npm run dev     # desenvolvimento
npm run lint    # eslint
npm run build   # build de produção
```
