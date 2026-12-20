# Portal Polícia Civil — Reduto RP (fictício)

Portal comunitário para roleplay. Não é órgão público, não é a Polícia Civil real e não possui vínculo oficial com a Reduto Online ou seus operadores.

## Visual
Tema cinematográfico de Polícia Civil fictícia para GTA RP: azul-marinho, dourado e detalhes vermelhos, com área de destaque e galeria de personagens uniformizados, viaturas e paisagens urbanas. As fotografias são carregadas de páginas públicas de comunidades/mods FiveM; confirme as permissões dos titulares antes de uso público contínuo ou substitua por capturas próprias autorizadas do Reduto RP. Referências das imagens de roleplay: fardamento de Polícia Civil em GTA V (https://www.gta5-mods.com/player/farda-policia-civil-de-sao-paulo-oiv), viaturas PCERJ/RJ (https://el.gta5-mods.com/vehicles/bravado-buffalo-s-rj-civil-police-add-on) e Jeep Polícia Civil (https://www.gta5-mods.com/vehicles/viatura-jeep-policia-civil-addon). Respeite os créditos e termos dos criadores dos mods; as imagens são carregadas diretamente das páginas de origem.

## Recursos
- Formulário público de denúncia, ocorrência e corregedoria.
- Protocolo e consulta de status.
- Login administrativo com cookie HttpOnly.
- Painel para listar registros e alterar status.
- Perfis admin, corregedoria e atendente (criação de usuários restrita ao admin).
- PostgreSQL, Helmet, limite de requisições, bcrypt e JWT.
- Logs de alterações.

## Requisitos
Node.js 20+ e PostgreSQL.

## Rodar localmente
1. Crie um banco PostgreSQL.
2. Execute `db/schema.sql` nesse banco.
3. Configure variáveis de ambiente:
   - `DATABASE_URL`
   - `JWT_SECRET` (segredo aleatório longo)
   - `BOOTSTRAP_ADMIN_USER`
   - `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 12 caracteres; usado apenas quando o banco ainda não possui usuários)
   - `COOKIE_SECURE=false` somente no desenvolvimento local
4. `npm install`
5. `npm start`

### Criar primeiro administrador
O servidor executa `db/schema.sql` na inicialização. Defina as variáveis `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` antes do primeiro start. Quando o banco estiver vazio, o servidor cria o primeiro administrador automaticamente com hash bcrypt. Depois de confirmar o acesso, limpe o valor de `BOOTSTRAP_ADMIN_PASSWORD` nas variáveis da hospedagem. O bootstrap não cria usuários se já existir qualquer usuário.

Para criação manual de emergência, depois de criar o schema, execute:
```bash
node -e "const {Pool}=require('pg');const b=require('bcryptjs');(async()=>{const p=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==='production'?{rejectUnauthorized:false}:false});const h=await b.hash(process.env.ADMIN_PASSWORD,12);await p.query('INSERT INTO users(username,password_hash,role) VALUES($1,$2,$3) ON CONFLICT(username) DO NOTHING',[process.env.ADMIN_USER,h,'admin']);await p.end();})();"
```
Defina `ADMIN_USER` e `ADMIN_PASSWORD` no terminal antes do comando. Não coloque credenciais no GitHub.

## Publicação

O repositório inclui `render.yaml` para criar o serviço no Render como Blueprint. O workflow `.github/workflows/ci.yml` valida a sintaxe JavaScript a cada push. O deploy ainda exige uma conta de hospedagem e um PostgreSQL externo; esses serviços não são provisionados pelo GitHub.

## Publicação gratuita (preparação)
### 1. GitHub
- Crie conta em https://github.com/signup
- Crie repositório público chamado `portal-policia-civil-reduto-rp`.
- Envie os arquivos desta pasta usando **Add file → Upload files**.
- Nunca envie `.env`, senhas, tokens ou URLs privadas do banco.

### 2. Neon (PostgreSQL)
- Crie projeto gratuito em https://neon.com/
- Copie a connection string PostgreSQL.
- Execute o conteúdo de `db/schema.sql` no SQL Editor do Neon.
- Guarde a connection string em local seguro.

### 3. Render (Node)
- Crie conta em https://render.com/
- New → Web Service → conecte GitHub → selecione o repositório.
- Build command: `npm install`; Start command: `npm start`.
- Configure `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE=true`, `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD`. `JWT_SECRET` deve ser um segredo aleatório longo. `ADMIN_USER` e `ADMIN_PASSWORD` são usados somente no procedimento de criação inicial descrito abaixo; não os grave no repositório.
- Faça deploy. O endereço será `https://nome-do-servico.onrender.com`.
- Depois do primeiro deploy, inicialize o administrador com o comando de criação acima usando Shell/Job compatível. Não exponha a senha, o hash ou a connection string em issues, commits ou mensagens públicas.

## Limitações e segurança antes de uso público
- O plano gratuito do Render pode suspender o serviço após inatividade; o primeiro acesso pode demorar.
- Neon Free tem cotas e pode suspender compute ao atingir limites. Verifique termos atuais.
- Não use para denúncias reais, dados pessoais reais, documentos, endereços ou informações sensíveis.
- Este é um starter técnico. Antes de abrir ao público, faça revisão de segurança independente, backups, política de retenção, proteção contra spam, upload seguro de evidências, recuperação de conta e testes de autorização.
- A interface não oferece upload de arquivos nesta versão.
- Para anonimato forte, não prometa anonimato absoluto: logs da hospedagem e rede podem existir.
