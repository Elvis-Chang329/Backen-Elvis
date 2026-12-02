import { Router } from 'express';
import {
    actualizarPerfil,
    crearInspeccion,
    eliminarInspeccion,
    listarInspecciones,
    loginInspector,
    obtenerInspeccion,
    obtenerPerfil,
    obtenerTiposInspeccion,
} from '../controllers/inspecta.controller';
import { verificarToken } from '../middlewares/auth.middleware';
import { manejarFotos } from '../middlewares/upload.middleware';

const router = Router();

router.post('/auth/login', loginInspector);
router.get('/perfil', verificarToken, obtenerPerfil);
router.put('/perfil', verificarToken, actualizarPerfil);
router.get('/tipos-inspeccion', verificarToken, obtenerTiposInspeccion);
router.get('/inspecciones', verificarToken, listarInspecciones);
router.post('/inspecciones', verificarToken, manejarFotos, crearInspeccion);
router.get('/inspecciones/:id', verificarToken, obtenerInspeccion);
router.delete('/inspecciones/:id', verificarToken, eliminarInspeccion);

export default router;
