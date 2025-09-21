const express=require('express')
const sqlite3=require('sqlite3')
const jwt=require('jsonwebtoken')
const bcrypt=require('bcryptjs')
const bodyParser=require('body-parser')
const cors=require('cors')
const fs=require('fs')
const schedule=require('./schedule.json')

const db=new sqlite3.Database('./data.db')
db.serialize(()=>{
  db.run('CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE, password TEXT)')
  db.run('CREATE TABLE IF NOT EXISTS schedule_data(id INTEGER PRIMARY KEY, day TEXT, data TEXT)')
  db.run('CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, event_id TEXT, student_name TEXT, status TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP)')
  db.run('CREATE TABLE IF NOT EXISTS activities(id INTEGER PRIMARY KEY, title TEXT, type TEXT, outcome_tags TEXT, section TEXT, subject TEXT, session_id INTEGER, start_time TEXT, end_time TEXT, status TEXT)')
  db.get('SELECT COUNT(*) as count FROM users', (err,row)=>{
    if(row&&row.count===0){
      const hash=bcrypt.hashSync('password123',10)
      db.run('INSERT INTO users(username,password) VALUES(?,?)',['admin',hash])
    }
  })
})

const secret='secretkey'
const app=express()
app.use(cors())
app.use(bodyParser.json())
app.use(express.static('public'))

function auth(req,res,next){
  const h=req.headers.authorization||''
  if(!h.startsWith('Bearer ')){res.status(401).json({error:'No token'});return}
  const token=h.slice(7)
  try{
    const user=jwt.verify(token,secret)
    req.user=user
    next()
  }catch(err){res.status(401).json({error:'Invalid token'})}
}

app.post('/api/login',(req,res)=>{
  const {username,password}=req.body
  db.get('SELECT * FROM users WHERE username=?',[username],(err,user)=>{
    if(!user){res.status(401).json({error:'Invalid'});return}
    if(!bcrypt.compareSync(password,user.password)){res.status(401).json({error:'Invalid'});return}
    const token=jwt.sign({id:user.id,username:user.username},secret,{expiresIn:'2h'})
    res.json({token})
  })
})

app.get('/api/schedule',auth,(req,res)=>{
  res.json(schedule)
})

app.get('/api/activities',auth,(req,res)=>{
  db.all('SELECT * FROM activities',(err,rows)=>{res.json(rows||[])})
})

app.post('/api/activities',auth,(req,res)=>{
  const a=req.body
  db.run('INSERT INTO activities(title,type,outcome_tags,section,subject,session_id,start_time,end_time,status) VALUES (?,?,?,?,?,?,?,?,?)',[a.title,a.type,a.outcome_tags,a.section,a.subject,a.session_id,a.start_time,a.end_time,a.status],function(err){res.json({id:this.lastID})})
})

app.put('/api/activities/:id',auth,(req,res)=>{
  const id=req.params.id
  const a=req.body
  db.run('UPDATE activities SET title=?,type=?,outcome_tags=?,section=?,subject=?,session_id=?,start_time=?,end_time=?,status=? WHERE id=?',[a.title,a.type,a.outcome_tags,a.section,a.subject,a.session_id,a.start_time,a.end_time,a.status,id],function(err){res.json({updated:this.changes})})
})

app.delete('/api/activities/:id',auth,(req,res)=>{
  const id=req.params.id
  db.run('DELETE FROM activities WHERE id=?',[id],function(err){res.json({deleted:this.changes})})
})

app.get('/api/attendance',auth,(req,res)=>{
  db.all('SELECT * FROM attendance',(err,rows)=>{res.json(rows||[])})
})

app.post('/api/attendance',auth,(req,res)=>{
  const {event_id,student_name,status}=req.body
  db.run('INSERT INTO attendance(event_id,student_name,status) VALUES(?,?,?)',[event_id,student_name,status],function(err){res.json({id:this.lastID})})
})

const port=process.env.PORT||3000
app.listen(port,()=>{
  console.log('Server running on '+port)
})