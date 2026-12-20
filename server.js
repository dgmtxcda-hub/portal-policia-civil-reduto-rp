require('express-async-errors');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const examQuestions = require('./exam-bank');
const PASS_PERCENT = 0.70;
const PASS_MARK = Math.ceil(examQuestions.length * PASS_PERCENT);

const app = express();
app.set('trust proxy', 1);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false });
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET;
if (!SECRET || !process.env.DATABASE_URL) {
  console.error('Configure JWT_SECRET e DATABASE_URL nas variaveis de ambiente.');
  process.exit(1);
}
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '80kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false }));

function auth(req,res,next) {
  try {
    const token = req.cookies.pcrp_session;
    const data = jwt.verify(token, SECRET);
    req.user = data;
    next();
  } catch { res.status(401).json({ error: 'Sessao expirada. Entre novamente.' }); }
}
function roles(...allowed) {
  return (req,res,next) => allowed.includes(req.user.role) ? next() : res.status(403).json({error:'Acesso nao autorizado.'});
}
function protocol() {
  return 'PCRP-' + new Date().toISOString().slice(0,10).replaceAll('-','') + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}
function applicationProtocol() {
  return 'ALIST-' + new Date().toISOString().slice(0,10).replaceAll('-','') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
}

app.post('/api/applications', async (req,res) => {
  const b=req.body||{};
  const required=['characterName','gameId','characterAge','cityTime','discord','availability','experience','motivation','rpExperience','characterJob','priorOrg','rpHours','desiredSector','characterBio'];
  if(required.some(k=>!String(b[k]??'').trim()))return res.status(400).json({error:'Preencha todos os campos obrigatórios.'});
  const age=Number(b.characterAge);
  if(!Number.isInteger(age)||age<17||age>99)return res.status(400).json({error:'A idade do personagem deve estar entre 17 e 99 anos.'});
  if(String(b.motivation).trim().length<30||String(b.rpExperience).trim().length<20)return res.status(400).json({error:'Complete os campos de motivação e experiência com mais detalhes.'});
  const p=applicationProtocol();
  try{
    await pool.query(`INSERT INTO applications(protocol,character_name,game_id,character_age,city_time,discord,availability,experience,motivation,rp_experience,character_job,prior_org,rp_hours,desired_sector,character_bio)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [p,String(b.characterName).trim().slice(0,100),String(b.gameId).trim().slice(0,40),age,String(b.cityTime).slice(0,40),String(b.discord).trim().slice(0,100),String(b.availability).slice(0,40),String(b.experience).slice(0,100),String(b.motivation).trim().slice(0,1800),String(b.rpExperience).trim().slice(0,1800),String(b.characterJob).trim().slice(0,100),String(b.priorOrg).trim().slice(0,160),String(b.rpHours).trim().slice(0,60),String(b.desiredSector).trim().slice(0,80),String(b.characterBio).trim().slice(0,1800)]);
    res.status(201).json({protocol:p,message:'Candidatura recebida. Prova liberada.',examAvailable:true});
  }catch(e){console.error(e);res.status(500).json({error:'Não foi possível receber sua candidatura. Tente novamente.'});}
});
app.get('/api/applications/:protocol',async(req,res)=>{
  const {rows}=await pool.query(`SELECT a.protocol,a.status,a.staff_message,a.created_at,a.updated_at,e.score,e.passed,e.submitted_at FROM applications a LEFT JOIN exam_attempts e ON e.application_id=a.id WHERE a.protocol=$1`,[req.params.protocol]);
  if(!rows.length)return res.status(404).json({error:'Protocolo não encontrado.'});
  res.json(rows[0]);
});
app.get('/api/admin/applications',auth,roles('admin','corregedoria','atendente'),async(req,res)=>{
  const {rows}=await pool.query('SELECT a.protocol,a.character_name,a.game_id,a.discord,a.motivation,a.status,a.staff_message,a.created_at,e.score,e.passed,COALESCE(sec.violation_count,0) AS violations FROM applications a LEFT JOIN exam_attempts e ON e.application_id=a.id LEFT JOIN exam_security_events sec ON sec.application_id=a.id ORDER BY a.created_at DESC LIMIT 500');
  res.json(rows);
});
app.patch('/api/admin/applications/:protocol',auth,roles('admin','corregedoria','atendente'),async(req,res)=>{
  const {status,staff_message}=req.body||{};
  const allowed=['recebida','em_analise','convocado_taf','aprovado_taf','entrevista','aprovado','reprovado'];
  if(!allowed.includes(status))return res.status(400).json({error:'Etapa inválida.'});
  const {rows}=await pool.query('UPDATE applications SET status=$1,staff_message=$2,updated_at=NOW() WHERE protocol=$3 RETURNING protocol',[status,String(staff_message||'').slice(0,1200)||null,req.params.protocol]);
  if(!rows.length)return res.status(404).json({error:'Candidatura não encontrada.'});
  res.json({ok:true});
});

// A ordem das alternativas é embaralhada por candidato e questão.
 // O HMAC mantém a mesma ordem durante a prova, sem expor o gabarito ao navegador.
function shuffledExamFor(protocol) {
 return examQuestions.map((q,i)=>{
  const choices=q.choices.map((text,originalIndex)=>({text,originalIndex}));
  choices.sort((a,b)=>{
   const ha=crypto.createHmac('sha256',SECRET).update(`${protocol}:exam:${i}:${a.originalIndex}`).digest('hex');
   const hb=crypto.createHmac('sha256',SECRET).update(`${protocol}:exam:${i}:${b.originalIndex}`).digest('hex');
   return ha.localeCompare(hb);
  });
  return {id:i+1,category:q.category,prompt:q.prompt,choices:choices.map(x=>x.text),correctChoice:choices.findIndex(x=>x.originalIndex===q.answer)};
 });
}
app.get('/api/applications/:protocol/exam',async(req,res)=>{
 const {rows}=await pool.query('SELECT id FROM applications WHERE protocol=$1',[req.params.protocol]);
 if(!rows.length)return res.status(404).json({error:'Protocolo não encontrado.'});
 const attempt=await pool.query('SELECT score,passed FROM exam_attempts WHERE application_id=$1',[rows[0].id]);
 if(attempt.rows.length)return res.status(409).json({error:'Esta candidatura já possui uma prova enviada.',result:attempt.rows[0]});
 const security=await pool.query('SELECT violation_count,disqualified FROM exam_security_events WHERE application_id=$1',[rows[0].id]);
 if(security.rows[0]?.disqualified)return res.status(403).json({error:'Prova bloqueada por violações das regras anti-cola.',disqualified:true});
 const questions=shuffledExamFor(req.params.protocol);
 res.json({total:questions.length,passMark:PASS_MARK,passPercent:70,difficulty:'máxima',questions:questions.map(({correctChoice,...q})=>q),violations:security.rows[0]?.violation_count||0,maxViolations:2});
});
app.post('/api/applications/:protocol/exam/violation',async(req,res)=>{
 const {rows}=await pool.query('SELECT id FROM applications WHERE protocol=$1',[req.params.protocol]);
 if(!rows.length)return res.status(404).json({error:'Protocolo não encontrado.'});
 const attempt=await pool.query('SELECT id FROM exam_attempts WHERE application_id=$1',[rows[0].id]);
 if(attempt.rows.length)return res.status(409).json({error:'A prova já foi finalizada.'});
 const {rows:security}=await pool.query(`INSERT INTO exam_security_events(application_id,violation_count,last_event_at,disqualified)
 VALUES($1,1,NOW(),FALSE)
 ON CONFLICT(application_id) DO UPDATE SET violation_count=exam_security_events.violation_count+1,last_event_at=NOW(),
 disqualified=(exam_security_events.violation_count+1)>=2
 RETURNING violation_count,disqualified`,[rows[0].id]);
 if(security[0].disqualified) await pool.query("UPDATE applications SET status='reprovado',updated_at=NOW() WHERE id=$1",[rows[0].id]);
 res.json({violations:security[0].violation_count,disqualified:security[0].disqualified,message:security[0].disqualified?'Prova encerrada por duas violações das regras anti-cola.':'Atenção: sair da tela da prova foi registrado. Uma nova violação encerrará sua avaliação.'});
});
app.post('/api/applications/:protocol/exam',async(req,res)=>{
 const {rows}=await pool.query('SELECT id FROM applications WHERE protocol=$1',[req.params.protocol]);
 if(!rows.length)return res.status(404).json({error:'Protocolo não encontrado.'});
 const security=await pool.query('SELECT disqualified FROM exam_security_events WHERE application_id=$1',[rows[0].id]);
 if(security.rows[0]?.disqualified)return res.status(403).json({error:'Prova encerrada por violação das regras anti-cola.'});
 const answers=req.body?.answers;
 if(!Array.isArray(answers)||answers.length!==examQuestions.length||answers.some(a=>!Number.isInteger(a)||a<0||a>3))return res.status(400).json({error:'Responda às 30 questões antes de enviar.'});
 const shuffledQuestions=shuffledExamFor(req.params.protocol);
 const correctAnswers=answers.reduce((sum,a,i)=>sum+(a===shuffledQuestions[i].correctChoice?1:0),0);
 const violations=Number(security.rows[0]?.violation_count||0);
 const penaltyPoints=violations*3;
 const score=Math.max(0,correctAnswers-penaltyPoints);
 const passed=score>=PASS_MARK;
 const percentage=Number(((score/examQuestions.length)*100).toFixed(1));
 try {
  await pool.query('INSERT INTO exam_attempts(application_id,score,passed,answers) VALUES($1,$2,$3,$4::jsonb)',[rows[0].id,score,passed,JSON.stringify(answers)]);
  await pool.query('UPDATE applications SET status=$1,updated_at=NOW() WHERE id=$2',[passed?'em_analise':'reprovado',rows[0].id]);
  res.json({score,total:examQuestions.length,passed,passMark:PASS_MARK,passPercent:70,percentage,correctAnswers,violations,penaltyPoints,message:passed?'Prova aprovada. Sua candidatura seguirá para análise da equipe.':'Prova não atingiu a nota mínima. A equipe poderá orientar os próximos passos.'});
 } catch(e){if(e.code==='23505')return res.status(409).json({error:'A prova já foi enviada para esta candidatura.'});throw e;}
});

app.get('/api/health', async (req,res) => {
  try { await pool.query('SELECT 1'); res.json({ok:true, service:'Portal RP'}); }
  catch { res.status(503).json({ok:false}); }
});
app.post('/api/cases', async (req,res) => {
  const {category, anonymous=false, reporterName='', reporterContact='', subject='', description='', involved='', occurredAt='', location=''} = req.body || {};
  if (!['denuncia','ocorrencia','corregedoria'].includes(category) || String(subject).trim().length < 4 || String(description).trim().length < 20) return res.status(400).json({error:'Confira categoria, assunto e relato (mínimo de 20 caracteres).'});
  if (String(subject).length > 160 || String(description).length > 6000) return res.status(400).json({error:'Limite de caracteres excedido.'});
  const p = protocol();
  try {
    await pool.query(`INSERT INTO cases(protocol,category,anonymous,reporter_name,reporter_contact,subject,description,involved,occurred_at,location)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [p,category,!!anonymous,anonymous?null:String(reporterName).slice(0,120),anonymous?null:String(reporterContact).slice(0,160),String(subject).trim(),String(description).trim(),String(involved).slice(0,500),String(occurredAt).slice(0,80),String(location).slice(0,180)]);
    res.status(201).json({protocol:p,message:'Registro recebido. Guarde seu protocolo.'});
  } catch(e) { console.error(e); res.status(500).json({error:'Nao foi possivel registrar. Tente novamente.'}); }
});
app.get('/api/cases/:protocol', async (req,res) => {
  const {rows} = await pool.query('SELECT protocol,category,subject,status,public_reply,created_at,updated_at FROM cases WHERE protocol=$1',[req.params.protocol]);
  if (!rows.length) return res.status(404).json({error:'Protocolo nao encontrado.'});
  res.json(rows[0]);
});
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Muitas tentativas. Aguarde 15 minutos.' } });
app.post('/api/admin/login', loginLimiter, async (req,res) => {
  const {username,password} = req.body || {};
  const {rows} = await pool.query('SELECT * FROM users WHERE username=$1 AND active=true',[String(username||'')]);
  if (!rows.length || !await bcrypt.compare(String(password||''), rows[0].password_hash)) return res.status(401).json({error:'Usuario ou senha invalidos.'});
  const token = jwt.sign({id:rows[0].id,username:rows[0].username,role:rows[0].role},SECRET,{expiresIn:'8h'});
  res.cookie('pcrp_session',token,{httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',maxAge:8*60*60*1000});
  res.json({username:rows[0].username,role:rows[0].role});
});
app.post('/api/admin/logout',(req,res)=>{res.clearCookie('pcrp_session');res.json({ok:true});});
app.get('/api/admin/me',auth,(req,res)=>res.json(req.user));
app.get('/api/admin/cases',auth,roles('admin','corregedoria','atendente'),async(req,res)=>{
  const {rows}=await pool.query(`SELECT c.protocol,c.category,c.subject,c.status,c.priority,c.anonymous,c.created_at,c.updated_at,u.username assigned
    FROM cases c LEFT JOIN users u ON u.id=c.assigned_to ORDER BY c.created_at DESC LIMIT 300`);
  res.json(rows);
});
app.get('/api/admin/cases/:protocol',auth,roles('admin','corregedoria','atendente'),async(req,res)=>{
  const {rows}=await pool.query('SELECT * FROM cases WHERE protocol=$1',[req.params.protocol]);
  if(!rows.length)return res.status(404).json({error:'Registro nao encontrado.'});
  res.json(rows[0]);
});
app.patch('/api/admin/cases/:protocol',auth,roles('admin','corregedoria','atendente'),async(req,res)=>{
  const {status,priority,publicReply,internalNotes}=req.body||{};
  const statuses=['recebido','em_analise','em_apuracao','concluido','arquivado'];
  const priorities=['baixa','normal','alta','urgente'];
  if(status && !statuses.includes(status))return res.status(400).json({error:'Status invalido.'});
  if(priority && !priorities.includes(priority))return res.status(400).json({error:'Prioridade invalida.'});
  const {rows}=await pool.query(`UPDATE cases SET status=COALESCE($1,status),priority=COALESCE($2,priority),
    public_reply=COALESCE($3,public_reply),internal_notes=COALESCE($4,internal_notes),updated_at=NOW()
    WHERE protocol=$5 RETURNING id,protocol`,[status||null,priority||null,publicReply===undefined?null:String(publicReply).slice(0,2000),internalNotes===undefined?null:String(internalNotes).slice(0,4000),req.params.protocol]);
  if(!rows.length)return res.status(404).json({error:'Registro nao encontrado.'});
  await pool.query('INSERT INTO audit_logs(user_id,case_id,action,details) VALUES($1,$2,$3,$4)',[req.user.id,rows[0].id,'atualizacao',JSON.stringify({status,priority})]);
  res.json({ok:true});
});
app.get('/api/admin/users',auth,roles('admin'),async(req,res)=>{
 const {rows}=await pool.query('SELECT id,username,role,active,created_at FROM users ORDER BY created_at DESC');res.json(rows);
});
app.post('/api/admin/users',auth,roles('admin'),async(req,res)=>{
 const {username,password,role}=req.body||{};
 if(!/^[a-zA-Z0-9_.-]{3,60}$/.test(username||'') || String(password||'').length<12 || !['admin','corregedoria','atendente'].includes(role)) return res.status(400).json({error:'Usuario: 3-60 caracteres. Senha: minimo 12. Cargo invalido.'});
 const hash=await bcrypt.hash(password,12);
 try {await pool.query('INSERT INTO users(username,password_hash,role) VALUES($1,$2,$3)',[username,hash,role]);res.status(201).json({ok:true});}
 catch {res.status(409).json({error:'Usuario ja existe.'});}
});
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:'Erro interno.'});});
async function initializeDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);

  // Bootstrap is only allowed when the database has no users at all.
  // Clear BOOTSTRAP_ADMIN_PASSWORD after the first successful login setup.
  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM users');
  if (Number(rows[0].total) === 0 && process.env.BOOTSTRAP_ADMIN_USER && process.env.BOOTSTRAP_ADMIN_PASSWORD) {
    const username = String(process.env.BOOTSTRAP_ADMIN_USER).trim();
    const password = String(process.env.BOOTSTRAP_ADMIN_PASSWORD);
    if (!/^[a-zA-Z0-9_.-]{3,60}$/.test(username) || password.length < 12) {
      throw new Error('Credenciais iniciais inválidas: usuário de 3 a 60 caracteres e senha de no mínimo 12.');
    }
    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      "INSERT INTO users(username,password_hash,role) VALUES($1,$2,'admin') ON CONFLICT(username) DO NOTHING",
      [username, hash]
    );
    console.log('Administrador inicial criado.');
  }
}

initializeDatabase()
  .then(() => app.listen(PORT, '0.0.0.0', () => console.log(`Portal RP ativo na porta ${PORT}`)))
  .catch(error => {
    console.error('Falha ao inicializar o banco de dados:', error.message);
    process.exit(1);
  });
