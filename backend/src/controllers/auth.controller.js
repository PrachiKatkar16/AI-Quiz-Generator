const userModel=require('../models/user.model')
const bcrypt=require("bcryptjs")
const jwt=require("jsonwebtoken")
const blackListTokenModel=require('../models/blacklist.model')


async function registerUser(req,res){
    const { username, email, password, name } = req.body
    const userName = username || name

    if(!userName || !email || !password){
        return res.status(400).json({
            message:"All fields are required"
        })
    }
    const isAlreadyExist=await userModel.findOne({
        $or:[
            {username:userName},
            {email}
        ]
    })
    if(isAlreadyExist){
        return res.status(409).json({
            message:"User already exists"
        })
    }
    const hashedPassword= await bcrypt.hash(password,10)
    const user=await userModel.create({
        username:userName,
        email,
        password:hashedPassword
    })

    const token=jwt.sign({
        userId:user._id,
        username:user.username
    },process.env.JWT_SECRET_KEY)
    const isProduction = process.env.NODE_ENV === 'production'
    const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'None' : 'Lax',
        path: '/',
        maxAge: 1000 * 60 * 60 * 24
    }

    res.cookie('token', token, cookieOptions)
    res.status(201).json({
        message:"User registered successfully",
        user: {
            _id: user._id,
            username: user.username,
            email: user.email
        }
    })
    
}
async function loginUser(req,res){
    const {email,password}=req.body;
    if(!email || !password){
        return res.status(400).json({
            message:"All fields are required"
        })
    }
    const user=await userModel.findOne({email})
    if(!user){
        return res.status(400).json({
            message:"Invalid credentials"
        })
    }
    const isPasswordValid=await bcrypt.compare(password,user.password)
    if(!isPasswordValid){
        return res.status(400).json({
            message:"Invalid credentials"
        })
    }
    const token=jwt.sign({
        userId:user._id,
        username:user.username
    },process.env.JWT_SECRET_KEY)
    const isProduction = process.env.NODE_ENV === 'production'
    const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'None' : 'Lax',
        path: '/',
        maxAge: 1000 * 60 * 60 * 24
    }
    res.cookie('token', token, cookieOptions)
    res.status(200).json({
        message:"User logged in successfully",
        user: {
            _id: user._id,
            username: user.username,
            email: user.email
        }
    })
}
async function logoutUser(req,res){
    const token=req.cookies.token
    if(token){
        await blackListTokenModel.create({token})
    }
    res.clearCookie("token")
    res.status(200).json({
        message:"User logged out sucessfully"
    })
}
module.exports={
    registerUser,
    loginUser,
    logoutUser
}