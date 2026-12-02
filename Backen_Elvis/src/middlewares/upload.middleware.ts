import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';

export const uploadDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) => {
        const extensions: Record<string, string> = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/webp': '.webp',
        };
        callback(null, `evidencia-${randomUUID()}${extensions[file.mimetype]}`);
    },
});

export const uploadFotos = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024, files: 3 },
    fileFilter: (_req, file, callback) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
            callback(new Error('Solo se permiten imágenes JPEG, PNG o WebP.'));
            return;
        }
        callback(null, true);
    },
}).array('fotografias', 3);

export const manejarFotos = (req: Request, res: Response, next: NextFunction): void => {
    uploadFotos(req, res, (error: unknown) => {
        if (!error) {
            next();
            return;
        }
        const status = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        res.status(status).json({
            message: error instanceof Error ? error.message : 'No se pudieron procesar las fotografías.',
        });
    });
};
