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
A galeria usa referências ilustrativas de GTA V/FiveM:
- Eleven Project — academia e TAF: https://elevenproject.eu/lspd-academia/
- GTA5-Mods — mapa/academia policial: https://fr.gta5-mods.com/maps/map-ecole-nationale-de-police-menyoo-hugoland2510
- Reckle Modifications — cadetes em treinamento: https://recklemodifications.com/products/lspd-eup-pack-v2
- GTA World — instrução física com oficiais e recrutas: https://forum.gta.world/en/topic/35460-the-special-enforcement-bureau/page/25/

Os arquivos são servidos pelos respectivos sites de origem, não pelo servidor do portal. A disponibilidade pode mudar conforme os proprietários removam ou restrinjam os arquivos. Para máxima estabilidade, substitua por capturas próprias do Reduto RP ou hospede imagens autorizadas no próprio repositório.

## Configuração
Requer Node.js 20+ e PostgreSQL. Configure `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE=true`, `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 12 caracteres) na hospedagem. O administrador inicial é criado apenas se a tabela de usuários estiver vazia. Após primeiro acesso, altere a senha e remova a variável de bootstrap.

## Segurança e privacidade
- Não solicite nem armazene documentos, endereço, telefone ou dados pessoais reais.
- Os campos são destinados a personagens e identificadores de jogo/Discord.
- A consulta pública exibe somente protocolo, etapa e mensagem de retorno.
- O portal é exclusivo para GTA RP e não tem validade fora da comunidade.
