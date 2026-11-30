import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {student, inscriptionUserWithoutSession, admin, teacher, teacherTest, agentConnected, origin, beforeTest, afterTest, deleteTestUser, sessionCookieOf} from "../common.ts";


beforeAll(beforeTest);
afterAll(afterTest);

//Test d'inscription depuis les requêtes HTTP (un URL)
describe("Inscription Failed", () => {
    it("Test d'inscription depuis les requêtes HTTP via un URL direct sans session", async () => {
        const res = await inscriptionUserWithoutSession(student.name, student.email, student.password)

        expect(res.status).toBe(400);

        const sessionCookie = sessionCookieOf(res);

        expect(sessionCookie).toBeUndefined();
    });
});

//Test d'inscription des profs en tant qu'admin

describe ("teacher inscription from Admin User", () => {
    it("Test d'inscription de prof depuis un utilisateur admin", async () => {
        const agent = await agentConnected(admin.email, admin.password)
        const res = await agent.post("/api/auth/admin/create-user").set("Origin", origin).send({...teacherTest})

        expect(res.status).toBe(200);
    })
})

//Test d'inscription des profs par des profs

describe ("teacher inscription from teacher", () => {
    it("Test d'inscription de prof par un prof", async () => {
        await deleteTestUser(teacherTest.email);
        const agent = await agentConnected(teacher.email, teacher.password)
        const res = await agent.post("/api/auth/admin/create-user").set("Origin", origin).send({...teacherTest})

        expect(res.status).toBe(403);
    })
})

//Test d'inscription des profs par des élèves

describe ("teacher inscription from student", () => {
    it("Test d'inscription de prof par un élève", async () => {
        await deleteTestUser(teacherTest.email);
        const agent = await agentConnected(student.email, student.password)
        const res = await agent.post("/api/auth/admin/create-user").set("Origin", origin).send({...teacherTest})

        expect(res.status).toBe(403);
    })
})