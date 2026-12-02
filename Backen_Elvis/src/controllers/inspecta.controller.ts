import { Request, Response } from 'express';
import { Op, QueryTypes, Transaction } from 'sequelize';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/user.model';
import TipoInspeccion from '../models/tipoInspeccion.model';
import Inspeccion from '../models/inspeccion.model';
import InspeccionFoto from '../models/inspeccionFoto.model';
import sequelize from '../config/database';
import { AuthRequest } from '../middlewares/auth.middleware';
import { uploadDir } from '../middlewares/upload.middleware';
import fs from 'fs/promises';
import path from 'path';

const profileResponse = (user: User) => {
    const plain = user.get({ plain: true }) as User & { nombre: string; apellido: string };
    return {
        id: plain.id,
        correo: plain.email,
        nombreCompleto: `${plain.nombre} ${plain.apellido}`.trim(),
        telefono: plain.telefono,
        cargo: plain.cargo || (plain.rol === 'administrador' ? 'Administrador' : 'Inspector'),
        zonaAsignada: plain.zonaAsignada || '',
        carneUltimos4: plain.carneUltimos4 || '2180',
    };
};

const validDate = (value: unknown): value is string => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const todayDateOnly = (): string => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
};

const uploadedFiles = (req: Request): Express.Multer.File[] =>
    Array.isArray(req.files) ? req.files as Express.Multer.File[] : [];

const cleanupUploadedFiles = async (files: Express.Multer.File[]): Promise<void> => {
    await Promise.all(files.map(async (file) => {
        try {
            await fs.unlink(file.path);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                console.error(`No se pudo limpiar el archivo subido ${path.basename(file.path)}:`, error);
            }
        }
    }));
};

const cleanupStoredPhotos = async (urls: string[]): Promise<void> => {
    await Promise.all(urls.map(async (url) => {
        try {
            const filename = decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
            if (!/^evidencia-[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) return;
            await fs.unlink(path.join(uploadDir, filename));
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                console.error('No se pudo limpiar una fotografía de inspección:', error);
            }
        }
    }));
};

export const loginInspector = async (req: Request, res: Response): Promise<void> => {
    const { correo, password } = req.body ?? {};
    if (typeof correo !== 'string' || typeof password !== 'string' || !correo.trim() || !password) {
        res.status(400).json({ message: 'Debes proporcionar correo y contraseña.' });
        return;
    }
    if (!process.env.JWT_SECRET) {
        console.error('JWT_SECRET no está configurado.');
        res.status(500).json({ message: 'El servidor no tiene configurada la autenticación.' });
        return;
    }

    try {
        const user = await User.findOne({ where: { email: { [Op.iLike]: correo.trim() } } });
        if (!user) {
            res.status(401).json({ message: 'Correo o contraseña incorrectos.' });
            return;
        }

        const storedPassword = String(user.contrasena);
        const passwordMatches = storedPassword.startsWith('$2')
            ? await bcrypt.compare(password, storedPassword)
            : storedPassword === password;
        if (!passwordMatches) {
            res.status(401).json({ message: 'Correo o contraseña incorrectos.' });
            return;
        }

        const token = jwt.sign(
            { correo: user.email },
            process.env.JWT_SECRET,
            { subject: String(user.id), expiresIn: '12h' }
        );
        res.json({ token, usuario: profileResponse(user) });
    } catch (error) {
        console.error('Error al iniciar sesión de inspector:', error);
        res.status(500).json({ message: 'No se pudo iniciar sesión.' });
    }
};

export const obtenerPerfil = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const user = await User.findByPk(req.usuario!.id);
        if (!user) {
            res.status(404).json({ message: 'Usuario no encontrado.' });
            return;
        }
        res.json(profileResponse(user));
    } catch (error) {
        console.error('Error al obtener perfil:', error);
        res.status(500).json({ message: 'No se pudo obtener el perfil.' });
    }
};

export const actualizarPerfil = async (req: AuthRequest, res: Response): Promise<void> => {
    const { nombreCompleto, telefono, cargo, zonaAsignada } = req.body ?? {};
    if ([nombreCompleto, telefono, cargo, zonaAsignada].some((value) => typeof value !== 'string' || !value.trim())) {
        res.status(400).json({ message: 'Nombre, teléfono, cargo y zona asignada son obligatorios.' });
        return;
    }
    const nameParts = (nombreCompleto as string).trim().split(/\s+/);
    const nombre = nameParts.shift()!;
    const apellido = nameParts.join(' ');

    try {
        const user = await User.findByPk(req.usuario!.id);
        if (!user) {
            res.status(404).json({ message: 'Usuario no encontrado.' });
            return;
        }
        await user.update({
            nombre,
            apellido,
            telefono: (telefono as string).trim(),
            cargo: (cargo as string).trim(),
            zonaAsignada: (zonaAsignada as string).trim(),
        });
        res.json(profileResponse(user));
    } catch (error) {
        console.error('Error al actualizar perfil:', error);
        res.status(500).json({ message: 'No se pudo actualizar el perfil.' });
    }
};

export const obtenerTiposInspeccion = async (_req: Request, res: Response): Promise<void> => {
    try {
        const tipos = await TipoInspeccion.findAll({
            attributes: ['id', 'nombre', 'descripcion'],
            order: [['id', 'ASC']],
        });
        res.json(tipos);
    } catch (error) {
        console.error('Error al obtener tipos de inspección:', error);
        res.status(500).json({ message: 'No se pudieron obtener los tipos de inspección.' });
    }
};

const inspectionResponse = (inspection: Inspeccion) => {
    const record = inspection.get({ plain: true }) as Inspeccion & {
        tipoInspeccion?: { nombre: string };
        fotografias?: InspeccionFoto[];
    };
    return {
        id: record.id,
        codigo: record.codigo,
        sitioEquipo: record.sitioEquipo,
        tipoInspeccionId: record.tipoInspeccionId,
        tipoInspeccionNombre: record.tipoInspeccion?.nombre,
        fechaInspeccion: record.fechaInspeccion,
        estado: record.estado,
        severidad: record.severidad,
        observaciones: record.observaciones,
        requiereSeguimiento: record.requiereSeguimiento,
        fechaSeguimiento: record.fechaSeguimiento,
        creadoEn: record.creadoEn,
        fotografias: (record.fotografias ?? []).map((foto) => ({
            id: foto.id,
            url: foto.url,
        })),
    };
};

const inspectionIncludes = [
    { model: TipoInspeccion, as: 'tipoInspeccion', attributes: ['nombre'] },
    { model: InspeccionFoto, as: 'fotografias', attributes: ['id', 'url'] },
];

export const listarInspecciones = async (req: AuthRequest, res: Response): Promise<void> => {
    const estado = req.query.estado;
    if (estado !== undefined && estado !== 'Conforme' && estado !== 'No conforme') {
        res.status(400).json({ message: 'El estado debe ser Conforme o No conforme.' });
        return;
    }
    try {
        const inspections = await Inspeccion.findAll({
            where: {
                usuarioId: req.usuario!.id,
                ...(estado ? { estado: estado as string } : {}),
            },
            include: inspectionIncludes,
            order: [['id', 'DESC']],
        });
        res.json(inspections.map(inspectionResponse));
    } catch (error) {
        console.error('Error al listar inspecciones:', error);
        res.status(500).json({ message: 'No se pudieron obtener las inspecciones.' });
    }
};

export const obtenerInspeccion = async (req: AuthRequest, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'El identificador de inspección no es válido.' });
        return;
    }
    try {
        const inspection = await Inspeccion.findOne({
            where: { id, usuarioId: req.usuario!.id },
            include: inspectionIncludes,
        });
        if (!inspection) {
            res.status(404).json({ message: 'Inspección no encontrada.' });
            return;
        }
        res.json(inspectionResponse(inspection));
    } catch (error) {
        console.error('Error al obtener inspección:', error);
        res.status(500).json({ message: 'No se pudo obtener la inspección.' });
    }
};

export const crearInspeccion = async (req: AuthRequest, res: Response): Promise<void> => {
    const files = uploadedFiles(req);
    const body = req.body ?? {};
    const sitioEquipo = typeof body.sitioEquipo === 'string' ? body.sitioEquipo.trim() : '';
    const tipoInspeccionId = Number(body.tipoInspeccionId);
    const fechaInspeccion = body.fechaInspeccion;
    const estado = body.estado;
    const requiereSeguimiento = body.requiereSeguimiento === true || body.requiereSeguimiento === 'true';
    const fechaSeguimiento = body.fechaSeguimiento || null;
    const severidad = body.severidad || null;
    const observaciones = typeof body.observaciones === 'string' ? body.observaciones.trim() : '';
    const minFotos = severidad === 'Crítica' ? 2 : 1;

    const invalid =
        sitioEquipo.length < 5 ||
        sitioEquipo.length > 60 ||
        !Number.isInteger(tipoInspeccionId) ||
        tipoInspeccionId < 1 ||
        !validDate(fechaInspeccion) ||
        fechaInspeccion > todayDateOnly() ||
        !['Conforme', 'No conforme'].includes(estado) ||
        (estado === 'No conforme' && (
            !['Baja', 'Media', 'Alta', 'Crítica'].includes(severidad) ||
            observaciones.length < 20
        )) ||
        (estado === 'Conforme' && severidad !== null) ||
        (requiereSeguimiento && (!validDate(fechaSeguimiento) || fechaSeguimiento <= fechaInspeccion)) ||
        (!requiereSeguimiento && fechaSeguimiento !== null) ||
        files.length < minFotos ||
        files.length > 3;
    if (invalid) {
        await cleanupUploadedFiles(files);
        res.status(400).json({ message: 'Los datos de la inspección no son válidos.' });
        return;
    }

    try {
        const inspection = await sequelize.transaction(async (transaction: Transaction) => {
            const user = await User.findByPk(req.usuario!.id, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (!user) throw new Error('INSPECTOR_NOT_FOUND');
            const tipo = await TipoInspeccion.findByPk(tipoInspeccionId, { transaction });
            if (!tipo) throw new Error('INSPECTION_TYPE_NOT_FOUND');

            const [sequence] = await sequelize.query<{ max: number | string }>(
                `SELECT COALESCE(MAX(
                     CASE WHEN codigo ~ '^INS-[^-]+-[0-9]+$'
                          THEN SPLIT_PART(codigo, '-', 3)::INTEGER
                          ELSE 0
                     END
                 ), 0) AS max
                 FROM inspecciones
                 WHERE usuario_id = :usuarioId`,
                {
                    replacements: { usuarioId: user.id },
                    transaction,
                    type: QueryTypes.SELECT,
                }
            );
            const codigo = `INS-${user.carneUltimos4 || '2180'}-${String(Number(sequence.max) + 1).padStart(3, '0')}`;
            const created = await Inspeccion.create({
                codigo,
                usuarioId: user.id,
                sitioEquipo,
                tipoInspeccionId,
                fechaInspeccion,
                estado,
                severidad,
                observaciones: observaciones || null,
                requiereSeguimiento,
                fechaSeguimiento: requiereSeguimiento ? fechaSeguimiento : null,
            }, { transaction });

            if (files.length > 0) {
                await InspeccionFoto.bulkCreate(files.map((file) => ({
                    inspeccionId: created.id,
                    url: `${process.env.BACKEND_PUBLIC_URL?.replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`}/uploads/${encodeURIComponent(file.filename)}`,
                })), { transaction });
            }
            return created;
        });

        const result = await Inspeccion.findByPk(inspection.id, { include: inspectionIncludes });
        if (!result) {
            res.status(500).json({ message: 'La inspección se guardó, pero no se pudo recuperar.' });
            return;
        }
        res.status(201).json(inspectionResponse(result));
    } catch (error) {
        await cleanupUploadedFiles(files);
        if (error instanceof Error && error.message === 'INSPECTOR_NOT_FOUND') {
            res.status(404).json({ message: 'Usuario no encontrado.' });
            return;
        }
        if (error instanceof Error && error.message === 'INSPECTION_TYPE_NOT_FOUND') {
            res.status(400).json({ message: 'El tipo de inspección no existe.' });
            return;
        }
        console.error('Error al crear inspección:', error);
        res.status(500).json({ message: 'No se pudo guardar la inspección.' });
    }
};

export const eliminarInspeccion = async (req: AuthRequest, res: Response): Promise<void> => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        res.status(400).json({ message: 'El identificador de inspección no es válido.' });
        return;
    }
    try {
        const inspection = await Inspeccion.findOne({
            where: { id, usuarioId: req.usuario!.id },
            include: [{ model: InspeccionFoto, as: 'fotografias', attributes: ['url'] }],
        });
        if (!inspection) {
            res.status(404).json({ message: 'Inspección no encontrada.' });
            return;
        }
        const photos = (inspection.get({ plain: true }) as Inspeccion & {
            fotografias?: InspeccionFoto[];
        }).fotografias ?? [];
        await sequelize.transaction(async (transaction) => inspection.destroy({ transaction }));
        await cleanupStoredPhotos(photos.map((photo) => photo.url));
        res.status(204).end();
    } catch (error) {
        console.error('Error al eliminar inspección:', error);
        res.status(500).json({ message: 'No se pudo eliminar la inspección.' });
    }
};
