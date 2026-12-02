import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import TipoInspeccion from './tipoInspeccion.model';
import User from './user.model';

export interface InspeccionAttributes {
    id: number;
    codigo: string;
    usuarioId: number;
    sitioEquipo: string;
    tipoInspeccionId: number;
    fechaInspeccion: string;
    estado: string;
    severidad: string | null;
    observaciones: string | null;
    requiereSeguimiento: boolean;
    fechaSeguimiento: string | null;
    creadoEn?: Date;
}

export interface InspeccionCreationAttributes extends Optional<
    InspeccionAttributes,
    'id' | 'severidad' | 'observaciones' | 'requiereSeguimiento' | 'fechaSeguimiento' | 'creadoEn'
> { }

class Inspeccion extends Model<InspeccionAttributes, InspeccionCreationAttributes> implements InspeccionAttributes {
    declare id: number;
    declare codigo: string;
    declare usuarioId: number;
    declare sitioEquipo: string;
    declare tipoInspeccionId: number;
    declare fechaInspeccion: string;
    declare estado: string;
    declare severidad: string | null;
    declare observaciones: string | null;
    declare requiereSeguimiento: boolean;
    declare fechaSeguimiento: string | null;
    declare creadoEn?: Date;
}

Inspeccion.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        codigo: {
            type: DataTypes.STRING(50),
            allowNull: false,
            unique: true,
        },
        usuarioId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'usuario_id',
            references: { model: 'usuarios', key: 'id' },
            onDelete: 'CASCADE',
        },
        sitioEquipo: {
            type: DataTypes.STRING(200),
            allowNull: false,
            field: 'sitio_equipo',
        },
        tipoInspeccionId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'tipo_inspeccion_id',
            references: { model: 'tipos_inspeccion', key: 'id' },
        },
        fechaInspeccion: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            field: 'fecha_inspeccion',
        },
        estado: {
            type: DataTypes.STRING(30),
            allowNull: false,
        },
        severidad: {
            type: DataTypes.STRING(20),
            allowNull: true,
        },
        observaciones: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        requiereSeguimiento: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: 'requiere_seguimiento',
        },
        fechaSeguimiento: {
            type: DataTypes.DATEONLY,
            allowNull: true,
            field: 'fecha_seguimiento',
        },
        creadoEn: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
            field: 'creado_en',
        },
    },
    {
        sequelize,
        tableName: 'inspecciones',
        timestamps: false,
    }
);

User.hasMany(Inspeccion, { foreignKey: 'usuarioId', as: 'inspecciones' });
Inspeccion.belongsTo(User, { foreignKey: 'usuarioId', as: 'usuario' });
TipoInspeccion.hasMany(Inspeccion, { foreignKey: 'tipoInspeccionId', as: 'inspecciones' });
Inspeccion.belongsTo(TipoInspeccion, { foreignKey: 'tipoInspeccionId', as: 'tipoInspeccion' });

export default Inspeccion;
