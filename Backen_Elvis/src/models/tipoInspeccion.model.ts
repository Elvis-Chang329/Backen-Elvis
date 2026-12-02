import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/database';

class TipoInspeccion extends Model {
    declare id: number;
    declare nombre: string;
    declare descripcion: string | null;
}

TipoInspeccion.init(
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        nombre: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },
        descripcion: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    },
    {
        sequelize,
        tableName: 'tipos_inspeccion',
        timestamps: false,
    }
);

export default TipoInspeccion;
