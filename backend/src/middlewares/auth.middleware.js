const jwt=require('jsonwebtoken')
const blackListTokenModel=require('../models/blacklist.model')

async function authUser(req,res,next){
    const token=req.cookies.token
    if(!token){
        return res.status(401).json({
            message:"Token is not provided"
        })
    }
    const isTokenblacklisted=await blackListTokenModel.findOne({token})
    if(isTokenblacklisted){
        return res.status(401).json({
            message:"Token is invalid"
        })
    }
    try {
        const decoded=await jwt.verify(token,process.env.JWT_SECRET_KEY)
        req.user=decoded
        next()
    } catch (error) {
         return res.status(401).json({
            message:"Invalid token",
        }) 
    }
}
module.exports={authUser}