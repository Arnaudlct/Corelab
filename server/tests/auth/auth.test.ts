import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { student, beforeTest, afterTest, connexionUser, sessionCookieOf } from "../common.ts";
import { wrongPassword, wrongEmail } from "./auth.helpers.ts";

beforeAll(beforeTest);
afterAll(afterTest);

describe("Success log in", () => {
    it("Test de connexion avec un id et mot de passe correct", async () => {
        const res = await connexionUser(student.email, student.password);

        expect(res.status).toBe(200);

        const sessionCookie = sessionCookieOf(res);

        expect(sessionCookie).toBeDefined();
        expect(sessionCookie).toContain("HttpOnly");
    });
});

describe("Failed log in", () => {
    it("Test de connexion avec un id et mot de passe incorrect", async () => {
        const res = await connexionUser(student.email, wrongPassword);

        expect(res.status).toBe(401);

        const sessionCookie = sessionCookieOf(res);

        expect(sessionCookie).toBeUndefined();
    });
});

describe("Unknown email", () => {
    it("réponse pareil pour un e-mail inconnu et un mauvais mot de passe", async () => {
        const wrongPasswordRes = await connexionUser(student.email, wrongPassword);

        const unknownEmailRes = await connexionUser(wrongEmail, student.password);

        expect(unknownEmailRes.status).toBe(wrongPasswordRes.status);
        expect(unknownEmailRes.body.message).toBe(wrongPasswordRes.body.message);
    });
})