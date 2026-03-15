import { Router } from "express";
import { PrismaClient } from "../generated/prisma/client.ts";
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import { createClient } from "redis";
import { validate_session, validate_logout } from "./middleware.js";
import crypto from "crypto"

const secretkey = process.env.JWTSECRET
const prisma = new PrismaClient()
const redis = createClient()
const router = Router()

await redis.connect()

router.post("/register", async (req, res) => {

    const { email, password } = req.body

    if (!email.trim() || !password.trim()) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const exists = await prisma.user.findFirst({
        where: {
            email: email
        }
    })

    if (exists) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const hashed_password = await bcrypt.hash(password, 10)

    const user = await prisma.user.create({
        data: {
            email: email,
            password: hashed_password,
        }
    })

    return res.status(201).json({ msg: "User Registered Successfully" })

})

router.post("/login", async (req, res) => {

    const { email, password } = req.body

    if (!email.trim() || !password.trim()) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const key = `loginfail:${email}:${req.ip}`
    const attempts = await redis.incr(key)
    if (attempts === 1) {
        await redis.expire(key, 600)
    }
    if (attempts > 5) {
        return res.status(429).json({ msg: "Too many failed login attempts try again later" })
    }

    const user = await prisma.user.findFirst({
        where: {
            email: email
        }
    })

    if (!user) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const result = await bcrypt.compare(password, user.password)

    if (!result) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const payload = {
        id: user.id,
        email: user.email
    }

    const access_token = jwt.sign(payload, secretkey, {
        expiresIn: "2m"
    })

    await redis.del(key)
    await redis.setEx(`user:${user.id}:status`, 125, "online")


    return res.status(200).json({ msg: "Login Successfull", token: access_token })
})

router.post("/logout", validate_logout, (req, res) => {
    return res.status(200).json({ msg: "Logout Successfull" })
})

router.post("/reset_request", validate_session, async (req, res) => {
    const code = crypto.randomUUID()
    await redis.setEx(`prc:${code}`, 80, req.user.id)

    return res.status(201).json({ code: code })
})

router.post("/password_reset", validate_session, async (req, res) => {
    const { code, new_password } = req.body

    if (!code.trim() || !new_password.trim()) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const result = await redis.get(`prc:${code}`)

    if (!result) {
        return res.status(400).json({ msg: "Invalid Code" })  
    }

    if (result !== req.user.id) {
        return res.status(400).json({ msg: "Invalid Credentials" })  
    }

    const exists = await prisma.user.findFirst({
        where: {
            id: result
        }
    })

    const hashed_password = await bcrypt.hash(new_password, 10)

    const user = await prisma.user.update({
        where: {
            id: result
        },
        data: {
            password: hashed_password,
        }
    })

    return res.status(201).json({ msg: "Password Changed Successfully" })
})

router.get("/stats", validate_session, async (req, res) => {

    const users = await prisma.user.count()

    return res.status(200).json({
        requester_id: req.user.id,
        requester_email: req.user.email,
        data: users
    })
})

export default router