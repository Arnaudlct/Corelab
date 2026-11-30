import { createAccessControl } from "better-auth/plugins";
import { defaultStatements } from "better-auth/plugins/admin/access";
import { adminAc } from "better-auth/plugins/admin/access";

export const statement = {
    ...defaultStatements
} as const;

export const ac = createAccessControl(statement);

export const admin = ac.newRole({
    ...adminAc.statements
})

export const student = ac.newRole({
    
})

export const teacher = ac.newRole({
})