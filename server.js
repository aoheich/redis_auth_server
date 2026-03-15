import express from "express"
import router from "./src/routes.js"

const port = process.env.PORT

const app = express()
app.use(express.json())
app.use("/api", router)

app.listen(port,() => {
    console.log(`Listening on port:${port}`)
})