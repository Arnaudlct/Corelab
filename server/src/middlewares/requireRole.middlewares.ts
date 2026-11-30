import type { Request, Response, NextFunction } from "express"

function requireRole (roles : Array<string>) {
    return function middleware (req: Request, res: Response, next: NextFunction) {
        const session = res.locals.session

        if (!session) {
            return res.status(401).json({message : "Veuillez vous connecter."})
        }
        if (roles.some((role) => role === session.user.role)) {
            next();
        } else {
            return res.status(403).json({message : "Cet utilisateur n'a pas accès à cette ressource."})
        }
    }
}

export default requireRole;