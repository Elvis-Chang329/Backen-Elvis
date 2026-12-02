import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
    usuario?: {
        id: number;
        correo: string;
    };
}

export const verificarToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    const [scheme, token] = authHeader?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !token) {
        res.status(401).json({ message: 'Token de autorización no proporcionado.' });
        return;
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        console.error('JWT_SECRET no está configurado.');
        res.status(500).json({ message: 'El servidor no tiene configurada la autenticación.' });
        return;
    }

    try {
        const payload = jwt.verify(token, secret);
        if (typeof payload === 'string') {
            res.status(403).json({ message: 'Token inválido o expirado.' });
            return;
        }

        const id = Number(payload.sub);
        if (!Number.isInteger(id) || id < 1 || typeof payload.correo !== 'string') {
            res.status(403).json({ message: 'Token inválido o expirado.' });
            return;
        }

        req.usuario = { id, correo: payload.correo };
        next();
    } catch {
        res.status(403).json({ message: 'Token inválido o expirado.' });
    }
};
