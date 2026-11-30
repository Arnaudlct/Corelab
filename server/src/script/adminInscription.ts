import { auth } from "../lib/auth.ts";

const name = "admin"
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const role = "admin"

if (!email || !password) {
    throw new Error("ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis dans le .env");
}

try {
    await auth.api.createUser({
        body: {
            name : name,
            email : email,
            password : password,
            role : role
        }
    })
} catch (e) {
    console.log("message d'erreur : " + e)
}