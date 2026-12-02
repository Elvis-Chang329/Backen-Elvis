import { Op } from 'sequelize';
import bcrypt from 'bcryptjs';
import User from '../models/user.model';
import TipoInspeccion from '../models/tipoInspeccion.model';

const TIPOS_INSPECCION = [
    ['Mantenimiento Eléctrico', 'Revisión de tableros, cableado y voltajes'],
    ['Seguridad Ocupacional', 'Revisión de extintores, señalización y equipo EPP'],
    ['Infraestructura', 'Revisión de muros, techos y salidas de emergencia'],
    ['Protección contra incendios', 'Revisión de extintores, alarmas y rutas de evacuación'],
];

export const seedInspectaData = async (): Promise<void> => {
    for (const [nombre, descripcion] of TIPOS_INSPECCION) {
        await TipoInspeccion.findOrCreate({
            where: { nombre },
            defaults: { nombre, descripcion },
        });
    }

    if (process.env.NODE_ENV !== 'development') return;

    const demoPassword = process.env.INSPECTA_DEMO_PASSWORD;
    if (!demoPassword) return;

    const correo = 'inspector.demo@example.test';
    const existing = await User.findOne({ where: { email: { [Op.iLike]: correo } } });
    if (existing) return;

    await User.create({
        nombre: 'Inspector',
        apellido: 'Demo',
        email: correo,
        usuario: 'inspector-demo',
        contrasena: await bcrypt.hash(demoPassword, 10),
        edad: 30,
        fechaNacimiento: '1996-01-01',
        telefono: '00000000',
        rol: 'censista',
        cargo: 'Inspector de demostración',
        zonaAsignada: 'Zona de demostración',
        carneUltimos4: '0000',
    });
};
