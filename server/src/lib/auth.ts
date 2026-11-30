import pool from '../database/db.ts';
import {betterAuth} from 'better-auth';
import {admin as adminPlugin} from "better-auth/plugins";
import {ac, student, teacher, admin} from './role.ts'
import dotenv from 'dotenv';
import sendEmail from './email.ts';

dotenv.config({
    path: `.env`
});

const clientOrigin = process.env.CLIENT_ORIGIN;
if (!clientOrigin) {
    throw new Error("Origine Client non définie")
}

export const auth = betterAuth ({
    database : pool,
    databaseHooks : {
        user : {
            create : {
                after : async (user) => {
                await auth.api.requestPasswordReset({
                    body : {
                        email : user.email,
                        redirectTo : `${process.env.CLIENT_ORIGIN}/reset-password`
                        }
                    })
                }
            }
        }
    }, 
    emailAndPassword: {
        enabled: true,
        disableSignUp: true,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({user, url}) => {
            const subjet = "Reset your password";
            const text = `Click the link to reset your password: ${url}`

            void sendEmail(user.email, subjet, text)
        },
    },
    session: {
        expiresIn: 60*60*24
    },
    trustedOrigins: [clientOrigin],
    advanced: {
        cookiePrefix: "corelab"
    },
    plugins: [
        adminPlugin({
            ac,
            roles: {
                admin,
                teacher,
                student
            },
            defaultRole: "student"
        })
    ]
})