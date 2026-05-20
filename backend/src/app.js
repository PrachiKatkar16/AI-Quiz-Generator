const express=require('express')
const cookieParser=require('cookie-parser')
const authRoutes=require('./routes/auth.route')
const documentRoutes=require('./routes/document.route')

const app=express()

app.use(express.json())
app.use(cookieParser())

app.use('/api/auth',authRoutes)
app.use('/api/upload',documentRoutes)
module.exports=app