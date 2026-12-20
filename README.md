# Portal de Alistamento — Polícia Civil Reduto Online RP

Portal de recrutamento para uma corporação fictícia de GTA Roleplay. Não é um órgão público, concurso oficial ou serviço da Polícia Civil real.

## Recursos
- Página de apresentação do processo seletivo e etapas do alistamento.
- Galeria ilustrativa com candidatos de GTA RP em TAF e oficiais/instrutores acompanhando atividades.
- Formulário de candidatura com dados de personagem e experiência no servidor.
- Protocolo de inscrição e consulta pública de andamento.
- Painel autenticado para equipe avaliar candidatos e atualizar etapa.
- PostgreSQL, bcrypt, JWT em cookie HttpOnly, Helmet e rate limiting.

## Banco
A inicialização executa `db/schema.sql`, criando a tabela `applications` junto às tabelas administrativas existentes. O banco existente não é apagado; os antigos registros de atendimento permanecem preservados.

## Imagens
As imagens de treinamento são ilustrativas e externas: vídeo/imagem de TAF GTA RP (https://www.youtube.com/watch?v=E-6ziI23hl0) e capturas de treinamento publicadas no fórum GTA World (https://forum.gta.world/en/topic/79694-lspd-advancement-program-candidates-observe-techniques-and-tactics-nr22016ag/). Para uso permanente, prefira capturas próprias do Reduto RP ou imagens com autorização dos criadores.

## Configuração
Requer Node.js 20+ e PostgreSQL. Configure `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE=true`, `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 12 caracteres) na hospedagem. O administrador inicial é criado apenas se a tabela de usuários estiver vazia. Após primeiro acesso, altere a senha e remova a variável de bootstrap.

## Segurança e privacidade
- Não solicite nem armazene documentos, endereço, telefone ou dados pessoais reais.
- Os campos são destinados a personagens e identificadores de jogo/Discord.
- A consulta pública exibe somente protocolo, etapa e mensagem de retorno.
- O portal é exclusivo para GTA RP e não tem validade fora da comunidade.
