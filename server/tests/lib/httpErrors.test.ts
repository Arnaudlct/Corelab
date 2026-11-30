import { describe, it, expect } from "vitest";
import { databaseError } from "../../src/lib/httpErrors.ts";

describe("databaseError", () => {
    it("traduit les codes PostgreSQL en statut et message", () => {
        expect(databaseError({ code: "23505" }).status).toBe(409);
        expect(databaseError({ code: "23503" }).status).toBe(404);
        expect(databaseError({ code: "22001" }).status).toBe(400);
        expect(databaseError({ code: "22P02" }).status).toBe(400);
        expect(databaseError({ code: "ECONNREFUSED" }).status).toBe(503);
        expect(databaseError(new Error("boom")).status).toBe(500);
    });

    it("utilise le message personnalisé quand il existe", () => {
        expect(databaseError({ code: "23505" }, { "23505": "Déjà inscrit." }).message).toBe("Déjà inscrit.");
        expect(databaseError(new Error("boom"), { default: "Impossible de récupérer vos classes." }).message)
            .toBe("Impossible de récupérer vos classes.");
    });
});
