import jwt from "jsonwebtoken"
import { PrismaClient } from "../generated/prisma/client.ts"
import { createClient } from "redis"

const redis = createClient()
const prisma = new PrismaClient()
await redis.connect()

export const validate_session = async (req, res, next) => {
    try {
        const auth_header = req.headers["authorization"]
        if (!auth_header) {
            return res.status(401).json({ msg: "Authorization Required" })
        }

        const parts = auth_header.split(" ")

        if (parts.length !== 2 || parts[0] !== "Bearer") {
            return res.status(401).json({ msg: "Invalid Authorization Format" })
        }

        const token = parts[1]

        const result = await redis.get(`blacklist:${token}`) 

        if( result ) {
            return res.status(401).json({ msg: "Authorization Required" })
        }

        const payload = jwt.verify(token, process.env.JWTSECRET)
        const db_user = await prisma.user.findFirst({
            where: {
                id: payload.id
            }
        })

        if (!db_user) {
            return res.status(401).json({ msg: "Invalid Credentials" })
        }

        const status = await redis.get(`user:${payload.id}:status`)
        if (status !== "online") {
            return res.status(401).json({ msg: "Login Again" })
        }

        req.user = { id: payload.id, email: payload.email }
        next()

    } catch (error) {
        console.error(error)
        return res.status(401).json({ msg: "Invalid or Expired Token" })
    }
}

export const validate_logout = async (req, res, next) => {
    try {
        const auth_header = req.headers["authorization"]
        if (!auth_header) {
            return res.status(401).json({ msg: "Authorization Required" })
        }

        const parts = auth_header.split(" ")

        if (parts.length !== 2 || parts[0] !== "Bearer") {
            return res.status(401).json({ msg: "Invalid Authorization Format" })
        }

        const token = parts[1]
        
        const payload = jwt.verify(token, process.env.JWTSECRET)
        
        await redis.setEx(`blacklist:${token}`, 120, "true")
        await redis.setEx(`user:${payload.id}:status`, 125, "offline")
        
        next()

    } catch (error) {
        console.error(error)
        return res.status(401).json({ msg: "Invalid or Expired Token" })
    }
}