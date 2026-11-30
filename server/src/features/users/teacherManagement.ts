import pool from "../../database/db.ts";
import type { Response, Request } from "express";

export async function teacherList(req: Request, res: Response) {
    try {
        const result = await pool.query(`SELECT name, email, "createdAt", "updatedAt" FROM "user" WHERE role = 'teacher' ORDER BY name ASC`);
        res.status(200).json({data: result.rows})
    } catch (e) {
        res.status(500).json({message: "Une erreur est survenue."})
    }
}