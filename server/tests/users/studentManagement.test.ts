import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { beforeTest, afterTest, studentTest, admin, teacher, student, origin, deleteTestUser, agentConnected } from "../common.ts";

beforeAll(beforeTest);
afterAll(afterTest);

describe("Student Inscription from teacher", () => {
    it("Test d'inscription d'un étudiant depuis un utilisateur prof", async () => {
        await deleteTestUser(studentTest.email)
        const agent = await agentConnected(teacher.email, teacher.password)
        const res = await agent.post('/api/students/inscription').set("origin", origin).send({...studentTest});

        expect(res.status).toBe(201);
    })
})

describe("Student Inscription from student", () => {
    it("Test d'un étudiant depuis un utilisateur étudiant", async () => {
        await deleteTestUser(studentTest.email)
        const agent = await agentConnected(student.email, student.password);
        const res = await agent.post('/api/students/inscription').set("origin", origin).send({...studentTest});

        expect(res.status).toBe(403);
    })
})

describe("Student inscription from admin", () => {
    it("Test d'un inscription d'un étudiant depuis un utilisateur admin", async () => {
        await deleteTestUser(studentTest.email);
        const agent = await agentConnected(admin.email, admin.password);
        const res = await agent.post('/api/students/inscription').set("origin", origin).send({...studentTest});

        expect(res.status).toBe(403);
    })
})