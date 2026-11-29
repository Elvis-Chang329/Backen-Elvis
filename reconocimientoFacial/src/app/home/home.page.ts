import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, ViewChild } from '@angular/core';
import type { ElementRef, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { IonHeader, IonToolbar, IonContent, IonInput, IonSpinner, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  scanOutline,
  cameraOutline,
  personOutline,
  shieldCheckmarkOutline,
  personAddOutline,
  timeOutline,
  checkmarkCircle,
  alertCircle,
  refreshOutline,
  codeSlashOutline,
  chevronDownOutline,
  chevronUpOutline,
  sparklesOutline,
  cloudDoneOutline,
  closeOutline,
  globeOutline,
  videocamOutline,
  fingerPrintOutline,
  imageOutline,
  addCircleOutline,
  saveOutline,
  checkmarkCircleOutline,
  mailOutline,
  calendarOutline,
  callOutline,
} from 'ionicons/icons';

import { configureFaceLiveness, mountFaceLivenessWidget } from '../services/face-liveness-widget';
import { FaceRecognitionService } from '../services/face-recognition';
import { ProfileService } from '../services/profile.service';
import type { UserProfile } from '../services/profile.service';

interface BiometriaResultado {
  tipo: 'success' | 'danger' | 'warning' | 'info';
  titulo: string;
  mensaje: string;
  detalles?: any;
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonContent, IonInput, IonSpinner, IonIcon],
})
export class HomePage implements OnDestroy {
  @ViewChild('livenessMount') livenessMount?: ElementRef<HTMLDivElement>;

  // Pestañas / Vistas: 'biometria' | 'perfil' | 'crear' (Sin Login)
  vistaActual: 'biometria' | 'perfil' | 'crear' = 'biometria';

  // 1. Estado de "Mi Perfil"
  perfilIdInput: string = '';
  perfilData: UserProfile | null = null;
  perfilCargando: boolean = false;
  perfilError: string = '';
  perfilErrorTecnico: unknown = null;
  perfilDetallesErrorVisibles: boolean = false;
  perfilMsg: string = '';
  subiendoFotoPerfil: boolean = false;

  // 2. Estado de "Crear Perfil"
  nuevoUsuario: UserProfile = {
    nombre: '',
    apellido: '',
    usuario: '',
    email: '',
    contrasena: '123456',
    edad: 25,
    fechaNacimiento: '2000-01-01',
    telefono: '',
    rol: 'censista',
    foto: null,
  };
  crearFotoPreview: string | null = null;
  crearCargando: boolean = false;
  crearError: string = '';
  crearErrorTecnico: unknown = null;
  crearDetallesErrorVisibles: boolean = false;
  crearMsg: string = '';

  // 3. Estado de "Biometría Face Liveness"
  userId: string = '';
  fotoBase64: string | null = null;
  cargando: boolean = false;
  textoCarga: string = '';
  resultado: BiometriaResultado | null = null;
  mostrarDetalles: boolean = false;

  // Face Liveness State
  mostrarLiveness: boolean = false;
  modoLiveness: 'registro' | 'verificacion' = 'registro';
  sessionId: string | null = null;
  private desmontarWidgetLiveness: (() => void) | null = null;
  private livenessFinalizando = false;

  constructor(
    private faceService: FaceRecognitionService,
    private profileService: ProfileService,
    private cdr: ChangeDetectorRef,
  ) {
    addIcons({
      scanOutline,
      cameraOutline,
      personOutline,
      shieldCheckmarkOutline,
      personAddOutline,
      timeOutline,
      checkmarkCircle,
      alertCircle,
      refreshOutline,
      codeSlashOutline,
      chevronDownOutline,
      chevronUpOutline,
      sparklesOutline,
      cloudDoneOutline,
      closeOutline,
      globeOutline,
      videocamOutline,
      fingerPrintOutline,
      imageOutline,
      addCircleOutline,
      saveOutline,
      checkmarkCircleOutline,
      mailOutline,
      calendarOutline,
      callOutline,
    });
  }

  cambiarVista(vista: 'biometria' | 'perfil' | 'crear') {
    this.vistaActual = vista;
    this.resultado = null;
    this.perfilMsg = '';
    this.crearMsg = '';
    if (vista === 'perfil' && !this.perfilData) {
      this.cargarPerfil(this.userId);
    }
    this.cdr.detectChanges();
  }

  // ==========================================
  // MÉTODOS DE PERFIL (CONSULTA Y ACTUALIZAR FOTO)
  // ==========================================
  formatFoto(foto: string | null | undefined): string | null {
    if (!foto) return null;
    const trimmed = String(foto).trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    return `data:image/jpeg;base64,${trimmed}`;
  }

  onFotoError() {
    const targetId = this.perfilData?.usuario || this.perfilData?.id || this.userId;
    if (targetId && this.perfilData) {
      // Fallback al endpoint HTTP raw con cache busting
      this.perfilData.foto = `${this.profileService.getRawPhotoUrl(targetId)}?t=${Date.now()}`;
      this.cdr.detectChanges();
    }
  }

  async cargarPerfil(idABuscar?: string) {
    const id = (idABuscar || this.perfilIdInput || this.userId).trim();
    if (!id) return;

    try {
      this.perfilCargando = true;
      this.perfilError = '';
      this.perfilErrorTecnico = null;
      this.perfilDetallesErrorVisibles = false;
      this.perfilMsg = '';
      this.perfilData = null;
      this.cdr.detectChanges();

      const user = await this.profileService.getUser(id);
      if (user.foto) {
        user.foto = this.formatFoto(user.foto);
      }
      this.perfilData = user;
      this.perfilIdInput = user.usuario || String(user.id || '');
      this.userId = user.usuario || String(user.id || '');
      this.perfilMsg = `Perfil de "${user.nombre} ${user.apellido}" cargado correctamente.`;
    } catch (err: unknown) {
      this.perfilErrorTecnico = err;
      this.perfilError = this.mensajeErrorAmigable(
        err,
        `No encontramos el perfil "${id}". Revisa que el nombre de usuario esté bien escrito o crea un perfil nuevo.`,
        'No pudimos cargar el perfil. Inténtalo de nuevo.',
      );
    } finally {
      this.perfilCargando = false;
      this.cdr.detectChanges();
    }
  }

  async capturarFotoPerfil(source: 'camera' | 'photos') {
    const targetSource = source === 'camera' ? CameraSource.Camera : CameraSource.Photos;
    const targetId = this.perfilData?.usuario || this.perfilData?.id || this.userId || 'joel';

    try {
      this.subiendoFotoPerfil = true;
      this.perfilError = '';
      this.perfilErrorTecnico = null;
      this.perfilDetallesErrorVisibles = false;
      this.perfilMsg = 'Abriendo cámara o galería...';
      this.cdr.detectChanges();

      const photo = await Camera.getPhoto({
        source: targetSource,
        resultType: CameraResultType.DataUrl,
        width: 600,
        quality: 70,
        allowEditing: false,
      });

      if (!photo.dataUrl) throw new Error('No se obtuvo imagen');

      this.perfilMsg = 'Preparando la foto...';
      this.cdr.detectChanges();
      const compressed = await this.profileService.compressDataUrl(photo.dataUrl, 600, 0.7);

      this.perfilMsg = 'Guardando la foto del perfil...';
      this.cdr.detectChanges();
      const savedPhoto = await this.profileService.uploadUserPhoto(targetId, compressed);

      if (this.perfilData) {
        this.perfilData = { ...this.perfilData, foto: this.formatFoto(savedPhoto) || compressed };
      }
      this.perfilMsg = 'Foto de perfil actualizada correctamente.';
    } catch (err: unknown) {
      if (!(err instanceof Error) || err.message !== 'User cancelled photos app') {
        this.perfilErrorTecnico = err;
        this.perfilError = this.mensajeErrorAmigable(
          err,
          'No encontramos este perfil para actualizar la foto. Vuelve a cargarlo e inténtalo otra vez.',
          'No pudimos actualizar la foto. Inténtalo de nuevo.',
        );
      }
    } finally {
      this.subiendoFotoPerfil = false;
      this.cdr.detectChanges();
    }
  }

  usarUsuarioEnBiometria() {
    if (this.perfilData?.usuario) {
      this.userId = this.perfilData.usuario;
    }
    this.cambiarVista('biometria');
  }

  // ==========================================
  // MÉTODOS DE CREAR PERFIL (FORM + CAPTURA DE FOTO)
  // ==========================================
  async capturarFotoNuevoUsuario(source: 'camera' | 'photos') {
    const targetSource = source === 'camera' ? CameraSource.Camera : CameraSource.Photos;

    try {
      const photo = await Camera.getPhoto({
        source: targetSource,
        resultType: CameraResultType.DataUrl,
        width: 600,
        quality: 70,
        allowEditing: false,
      });

      if (!photo.dataUrl) throw new Error('No se obtuvo imagen');

      const compressed = await this.profileService.compressDataUrl(photo.dataUrl, 600, 0.7);
      this.crearFotoPreview = compressed;
      this.nuevoUsuario.foto = compressed;
      this.cdr.detectChanges();
    } catch {
      // Cancelado
    }
  }

  async guardarNuevoPerfil() {
    if (
      !this.nuevoUsuario.nombre.trim() ||
      !this.nuevoUsuario.apellido.trim() ||
      !this.nuevoUsuario.usuario.trim() ||
      !this.nuevoUsuario.email.trim()
    ) {
      this.crearError = 'Por favor completa al menos Nombre, Apellido, Usuario y Email.';
      return;
    }

    try {
      this.crearCargando = true;
      this.crearError = '';
      this.crearErrorTecnico = null;
      this.crearDetallesErrorVisibles = false;
      this.crearMsg = '';
      this.cdr.detectChanges();

      const creado = await this.profileService.createUser(this.nuevoUsuario);
      this.perfilData = creado;
      this.userId = creado.usuario || this.nuevoUsuario.usuario;
      this.perfilIdInput = this.userId;

      this.crearMsg = `¡Perfil "${creado.usuario || this.nuevoUsuario.usuario}" creado correctamente!`;

      // Limpiar formulario y cambiar a vista de Perfil
      setTimeout(() => {
        this.cambiarVista('perfil');
      }, 1200);
    } catch (err: unknown) {
      this.crearErrorTecnico = err;
      this.crearError = this.mensajeErrorAmigable(
        err,
        'No pudimos completar el registro porque el servicio no está disponible. Inténtalo más tarde.',
        'No pudimos crear el perfil. Revisa los datos e inténtalo de nuevo.',
      );
    } finally {
      this.crearCargando = false;
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy() {
    this.limpiarWidgetLiveness();
  }

  /**
   * Control seguro de estado de carga con watchdog anti-congelamiento
   */
  private setCargando(estado: boolean, mensaje: string = '') {
    this.cargando = estado;
    this.textoCarga = mensaje;
    this.cdr.detectChanges();

    if (estado) {
      setTimeout(() => {
        if (this.cargando) {
          this.cargando = false;
          this.procesarError('La solicitud está tardando', {
            message: 'La solicitud superó el tiempo de espera. La pantalla está lista para volver a intentarlo.',
          });
          this.cdr.detectChanges();
        }
      }, 32000);
    }
  }

  /**
   * Inicia el flujo completo de Face Liveness
   */
  async iniciarLiveness(modo: 'registro' | 'verificacion'): Promise<void> {
    if (!this.userId.trim()) {
      this.resultado = {
        tipo: 'warning',
        titulo: 'Escribe tu nombre de usuario',
        mensaje: 'Necesitamos tu nombre de usuario para iniciar la verificación facial.',
      };
      this.cdr.detectChanges();
      return;
    }

    this.resultado = null;
    this.mostrarDetalles = false;
    this.livenessFinalizando = false;

    try {
      configureFaceLiveness();
      this.setCargando(true, 'Preparando la verificación facial...');
      const res = await this.faceService.crearSesionLivenessBackend();
      this.sessionId = res.sessionId;
      this.modoLiveness = modo;
      this.setCargando(false);

      this.mostrarLiveness = true;
      this.cdr.detectChanges();

      setTimeout(() => this.montarWidgetLiveness(), 0);
    } catch (error: unknown) {
      this.setCargando(false);
      this.procesarError('No se pudo iniciar la verificación facial', error);
    }
  }

  private montarWidgetLiveness(): void {
    const host = this.livenessMount?.nativeElement;
    const sessionId = this.sessionId;

    if (!host || !sessionId) {
      this.manejarErrorLiveness(new Error('No se pudo preparar el componente de Face Liveness.'));
      return;
    }

    try {
      this.desmontarWidgetLiveness = mountFaceLivenessWidget(host, sessionId, {
        onAnalysisComplete: () => this.finalizarLiveness(),
        onError: (error) => this.manejarErrorLiveness(error),
        onUserCancel: () => this.cancelarLiveness(),
      });
    } catch (error) {
      this.manejarErrorLiveness(error);
    }
  }

  private limpiarWidgetLiveness(): void {
    this.desmontarWidgetLiveness?.();
    this.desmontarWidgetLiveness = null;
  }

  private manejarErrorLiveness(error: unknown): void {
    this.limpiarWidgetLiveness();
    this.mostrarLiveness = false;
    this.sessionId = null;
    this.livenessFinalizando = false;
    this.setCargando(false);
    this.procesarError('No se pudo completar la verificación facial', error);
    this.cdr.detectChanges();
  }

  private async finalizarLiveness(): Promise<void> {
    if (this.livenessFinalizando) {
      return;
    }

    this.livenessFinalizando = true;
    this.limpiarWidgetLiveness();
    this.mostrarLiveness = false;
    const currentSessionId = this.sessionId;
    if (!currentSessionId) {
      this.livenessFinalizando = false;
      this.manejarErrorLiveness(new Error('La sesión de Face Liveness ya no está disponible.'));
      return;
    }

    this.setCargando(
      true,
      this.modoLiveness === 'registro' ? 'Guardando tu rostro...' : 'Comparando tu rostro con el perfil...',
    );

    try {
      let res: any;
      if (this.modoLiveness === 'registro') {
        res = await this.faceService.registrarConLiveness(this.userId.trim(), currentSessionId);
        const ok = res?.ok === true && typeof res?.faceId === 'string' && res.faceId.trim().length > 0;
        if (ok) {
          this.resultado = {
            tipo: 'success',
            titulo: 'Rostro registrado',
            mensaje: `El rostro de "${this.userId}" se registró correctamente.`,
            detalles: res,
          };
          try {
            await this.faceService.registrarIndexacionBackend(this.userId.trim(), res.faceId);
          } catch (backendError) {
            this.resultado = {
              tipo: 'warning',
              titulo: 'Rostro registrado; perfil sin actualizar',
              mensaje:
                'El rostro se registró, pero no se pudo actualizar el estado del perfil. Inténtalo de nuevo más tarde.',
              detalles: { aws: res, backendError },
            };
          }
        } else {
          this.resultado = {
            tipo: 'warning',
            titulo: 'No se pudo registrar el rostro',
            mensaje: 'No pudimos completar el registro. Sigue las instrucciones de cámara e inténtalo de nuevo.',
            detalles: res,
          };
        }
      } else {
        res = await this.faceService.verificarConLiveness(this.userId.trim(), currentSessionId);
        const match = res?.ok === true && res?.matched === true;
        if (match) {
          const similarity = typeof res?.similarity === 'number' ? res.similarity : undefined;
          this.resultado = {
            tipo: 'success',
            titulo: 'Identidad confirmada',
            mensaje: `Confirmamos que "${this.userId}" coincide con el rostro de su perfil.${similarity !== undefined ? ` Coincidencia: ${similarity.toFixed(1)}%.` : ''}`,
            detalles: res,
          };
          try {
            await this.faceService.registrarVerificacionBackend(this.userId.trim(), true, similarity);
          } catch (backendError) {
            this.resultado = {
              tipo: 'warning',
              titulo: 'Identidad confirmada; perfil sin actualizar',
              mensaje:
                'Tu identidad fue confirmada, pero no se pudo actualizar el estado del perfil. Inténtalo de nuevo más tarde.',
              detalles: { aws: res, backendError },
            };
          }
        } else {
          this.resultado = {
            tipo: 'warning',
            titulo: 'No pudimos confirmar tu identidad',
            mensaje: `El rostro no coincide con el perfil de "${this.userId}". Asegúrate de tener buena iluminación e inténtalo de nuevo.`,
            detalles: res,
          };
        }
      }
    } catch (err: any) {
      this.procesarError(
        this.modoLiveness === 'registro' ? 'No se pudo registrar el rostro' : 'No se pudo verificar la identidad',
        err,
      );
    } finally {
      this.setCargando(false);
      this.livenessFinalizando = false;
    }
  }

  cancelarLiveness(): void {
    this.limpiarWidgetLiveness();
    this.mostrarLiveness = false;
    this.sessionId = null;
    this.livenessFinalizando = false;
    this.setCargando(false);
    this.resultado = {
      tipo: 'info',
      titulo: 'Prueba Cancelada',
      mensaje: 'La sesión de prueba de vida fue cancelada por el usuario.',
    };
    this.cdr.detectChanges();
  }

  async capturarFoto() {
    try {
      const image = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Camera,
      });

      if (image.base64String) {
        this.fotoBase64 = image.base64String;
        this.resultado = {
          tipo: 'info',
          titulo: 'Rostro Capturado',
          mensaje: 'Fotografía lista. Puedes usar los botones de Liveness para procesar.',
        };
      }
    } catch (error) {
      // Cancelado
    }
    this.cdr.detectChanges();
  }

  async consultarEstado() {
    if (!this.userId.trim()) return;
    this.setCargando(true, 'Consultando el estado de tu verificación...');
    this.resultado = null;

    try {
      const res = await this.faceService.consultarEstado(this.userId.trim());
      this.resultado = {
        tipo: 'info',
        titulo: 'Estado de verificación',
        mensaje: `Recuperamos el estado de verificación de "${this.userId}".`,
        detalles: res,
      };
    } catch (err: any) {
      this.procesarError('No se pudo consultar la verificación', err);
    } finally {
      this.setCargando(false);
    }
  }

  async consultarEstadoBackend() {
    if (!this.userId.trim()) return;
    this.setCargando(true, 'Consultando el estado del perfil...');
    this.resultado = null;

    try {
      const res = await this.faceService.consultarEstadoBackend(this.userId.trim());
      this.resultado = {
        tipo: 'success',
        titulo: 'Estado del perfil',
        mensaje: `Recibimos el estado del perfil de "${this.userId}".`,
        detalles: res,
      };
    } catch (err: any) {
      this.procesarError('No se pudo consultar el perfil', err);
    } finally {
      this.setCargando(false);
    }
  }

  async enrolarEnBackend() {
    if (!this.userId.trim()) return;
    this.setCargando(true, `Registrando el rostro de "${this.userId}"...`);
    this.resultado = null;

    try {
      const res = await this.faceService.registrarIndexacionBackend(this.userId.trim());
      this.resultado = {
        tipo: 'success',
        titulo: 'Rostro registrado',
        mensaje: `El rostro de "${this.userId}" se registró correctamente.`,
        detalles: res,
      };
      if (this.perfilData && (this.perfilData.usuario === this.userId || String(this.perfilData.id) === this.userId)) {
        this.perfilData.estado_biometria = 'REGISTRADO';
      }
    } catch (err: any) {
      this.procesarError('No se pudo registrar el rostro', err);
    } finally {
      this.setCargando(false);
    }
  }

  async simularVerificacionBackend() {
    if (!this.userId.trim()) return;
    this.setCargando(true, `Actualizando el estado de "${this.userId}"...`);
    this.resultado = null;

    try {
      const res = await this.faceService.registrarVerificacionBackend(this.userId.trim(), true, 97.4);
      this.resultado = {
        tipo: 'success',
        titulo: 'Identidad verificada',
        mensaje: `La identidad de "${this.userId}" se verificó correctamente.`,
        detalles: res,
      };
      if (this.perfilData && (this.perfilData.usuario === this.userId || String(this.perfilData.id) === this.userId)) {
        this.perfilData.estado_biometria = 'VERIFICADO';
      }
    } catch (err: any) {
      this.procesarError('No se pudo actualizar la verificación', err);
    } finally {
      this.setCargando(false);
    }
  }

  private mensajeErrorAmigable(err: unknown, mensaje404: string, mensajeGenerico: string): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 404) return mensaje404;
      if (err.status === 0) {
        return 'No pudimos conectar con el servicio. Revisa tu conexión a internet e inténtalo de nuevo.';
      }
      if (err.status === 400 || err.status === 422) {
        return 'Algunos datos no son válidos. Revísalos e inténtalo de nuevo.';
      }
      if (err.status === 409) {
        return 'Ya existe un perfil con alguno de esos datos. Revisa el usuario y el correo electrónico.';
      }
      if (err.status >= 500) {
        return 'El servicio tuvo un problema temporal. Espera un momento e inténtalo de nuevo.';
      }
    }

    if (err instanceof Error && (err.name === 'TimeoutError' || err.message.includes('Timeout'))) {
      return 'La solicitud está tardando más de lo esperado. Comprueba tu conexión e inténtalo de nuevo.';
    }

    return mensajeGenerico;
  }

  private procesarError(tituloDefault: string, err: unknown) {
    let titulo = tituloDefault;
    let mensaje =
      'No pudimos completar la solicitud. Inténtalo de nuevo y, si el problema continúa, consulta los detalles técnicos.';

    if (err instanceof HttpErrorResponse && err.status === 404) {
      titulo = 'No encontramos la información';
      mensaje =
        'No encontramos la información solicitada. Comprueba el nombre de usuario; si aún no has registrado tu rostro, hazlo primero.';
    } else if (err instanceof HttpErrorResponse && err.status === 0) {
      titulo = 'No pudimos conectar';
      mensaje =
        'Revisa tu conexión a internet e inténtalo de nuevo. Si tienes conexión, puede que el servicio no esté disponible temporalmente.';
    } else if (err instanceof HttpErrorResponse && err.status >= 500) {
      titulo = 'Problema temporal del servicio';
      mensaje = 'El servicio no pudo completar la solicitud. Espera un momento y vuelve a intentarlo.';
    } else if (err instanceof HttpErrorResponse && (err.status === 400 || err.status === 422)) {
      titulo = 'Revisa los datos';
      mensaje = 'No pudimos procesar la solicitud. Comprueba el nombre de usuario e inténtalo de nuevo.';
    } else if (err instanceof Error && (err.name === 'TimeoutError' || err.message.includes('Timeout'))) {
      titulo = 'La solicitud está tardando';
      mensaje = 'El servicio está tardando más de lo esperado. Comprueba tu conexión e inténtalo de nuevo.';
    }

    this.resultado = {
      tipo: 'danger',
      titulo,
      mensaje,
      detalles: err,
    };
    this.cdr.detectChanges();
  }
}
