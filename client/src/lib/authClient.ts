import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";
import {ac, admin, student, teacher} from "../../../server/src/lib/role"


export const authClient = createAuthClient({
    baseURL: "http://localhost:3001",
    plugins: [
        adminClient({
            ac,
            roles: {
                admin,
                student,
                teacher
            }
        })
    ]
})