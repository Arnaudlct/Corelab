import type { Request, Response, NextFunction } from "express";
import { auth } from "../lib/auth.ts";
import { fromNodeHeaders } from "better-auth/node";

async function requireAuth(req: Request, res: Response, next: NextFunction) {
    try {
        const session = await auth.api.getSession({
            headers : fromNodeHeaders(req.headers)
        })

        if (!session) {
            return res.status(401).json({message : "Votre session a expiré ou vous n'êtes pas connecté. Veuillez vous connecter."})
        } else {
            res.locals.session = session;
            next();
        }
    } catch (e) {
        return res.status(500).json({message: "Impossible de vérifier votre session. Réessayez plus tard."})
    }
}

export default requireAuth;