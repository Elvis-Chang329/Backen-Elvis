import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import Inspeccion from './inspeccion.model';

interface InspeccionFotoAttributes {
    id: number;
    inspeccionId: number;
    url: string;
    creadoEn?: Date;
}

type InspeccionFotoCreationAttributes = Optional<InspeccionFotoAttributes, 'id' | 'creadoEn'>;

class InspeccionFoto extends Model<InspeccionFotoAttributes, InspeccionFotoCreationAttributes> implements InspeccionFotoAttributes {
    declare id: number;
    declare inspeccionId: number;
    declare url: string;
    declare creadoEn?: Date;
}

InspeccionFoto.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        inspeccionId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: 'inspeccion_id',
            references: { model: 'inspecciones', key: 'id' },
            onDelete: 'CASCADE',
        },
        url: {
            type: DataTypes.STRING(500),
            allowNull: false,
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
        tableName: 'inspeccion_fotos',
        timestamps: false,
    }
);

Inspeccion.hasMany(InspeccionFoto, { foreignKey: 'inspeccionId', as: 'fotografias' });
InspeccionFoto.belongsTo(Inspeccion, { foreignKey: 'inspeccionId', as: 'inspeccion' });

export default InspeccionFoto;
