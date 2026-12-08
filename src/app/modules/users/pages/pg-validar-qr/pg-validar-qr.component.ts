import { Component, inject, input, signal, OnInit, OnDestroy } from '@angular/core';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SwCasService } from '../../../../utils/cas/sw-cas.service';
import { QrService } from '../../../../services/qr/QrService';
import { swUsuariosService } from '../../../../services/usuarios/Usuarios.service';
import { FotoService } from '../../../../services/otros/FotoService';
import { SkeletonModule } from 'primeng/skeleton';
import { DividerModule } from 'primeng/divider';
import { FieldsetModule } from 'primeng/fieldset';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Router } from '@angular/router';

import { AdminCarnetsService } from '../../../../services/admin/AdminCarnets.service';

@Component({
  selector: 'app-pg-validar-qr',
  imports: [
    ProgressSpinnerModule,
    SkeletonModule,
    DividerModule,
    FieldsetModule,
    ButtonModule,
    DialogModule,
  ],
  templateUrl: './pg-validar-qr.component.html',
  styleUrl: './pg-validar-qr.component.css',
})
export default class PgValidarQrComponent implements OnInit, OnDestroy {
  codigoQr = input.required<string>();
  private swCas = inject(SwCasService);
  private swQr = inject(QrService);
  private swUser = inject(swUsuariosService);
  private swFoto = inject(FotoService);
  private swAdmin = inject(AdminCarnetsService);
  private router = inject(Router);
  isValid = signal(true);

  isLoading = signal(true);
  errorMessage = signal<string>(
    'El código QR escaneado no es válido, ha expirado o no está registrado en el sistema.'
  );
  User = signal<any>({});
  foto = signal<string>('');
  isLoadingFoto = signal<boolean>(false);
  fotoNoDisponible = signal<boolean>(false);
  dependencia = signal<string>('');
  cargo = signal<string>('');
  nombreRol = signal<string>('');
  idRol = signal<number | null>(null);
  fechaFinCarnet = signal<string>('');

  showModal = signal<boolean>(false);
  private fotoObjectUrl: string | null = null;

  ngOnInit() {
    this.validarQr();
  }

  ngOnDestroy() {
    if (this.fotoObjectUrl) {
      URL.revokeObjectURL(this.fotoObjectUrl);
      this.fotoObjectUrl = null;
    }
  }

  esJsonValido(cadena: string) {
    try {
      JSON.parse(cadena);
      return true;
    } catch (error) {
      return false;
    }
  }

  validarQr = () => {
    let raw = this.codigoQr();
    if (!raw) {
      this.isLoading.set(false);
      this.isValid.set(false);
      return;
    }

    try {
      raw = decodeURIComponent(raw);
    } catch (e) {
      // Ignorar si ya está decodificado
    }

    const userInfo = this.swCas.getUserInfo();
    const usuarioRegistro = Number(userInfo?.per_id || 0);

    // Validación manual por número de cédula (desde el lector)
    if (raw.startsWith('CEDULA:')) {
      const cedula = raw.slice(7).replace(/[^0-9]/g, '').trim();
      if (!cedula) {
        this.isLoading.set(false);
        this.isValid.set(false);
        this.errorMessage.set('Número de cédula no válido.');
        return;
      }
      this.validarPorCedula(cedula, usuarioRegistro);
      return;
    }

    let intIdQr: any = null;
    let strHash: string = '';

    if (raw.includes('|')) {
      const parts = raw.split('|');
      if (parts.length >= 2) {
        intIdQr = parts[0].trim();
        strHash = parts[1].trim();
      }
    } else if (this.esJsonValido(raw)) {
      const infoQr = JSON.parse(raw);
      intIdQr = infoQr.intIdQr || infoQr.id || infoQr.i;
      strHash = infoQr.strHash || infoQr.hash || infoQr.h;
    }

    if (!intIdQr || !strHash) {
      this.isLoading.set(false);
      this.isValid.set(false);
      this.swAdmin.registrarAccesoInvalido({
        strUsuarioRegitro: String(userInfo?.per_id || userInfo?.cedula || 'DESCONOCIDO'),
        intTipoRegistro: 1,
        strMotivoRechazo: 'Código QR no reconocido o con formato incompatible',
        strCodigoLeido: raw.slice(0, 200),
      }).subscribe({ error: () => {} });
      return;
    }

    const datos: IQrValidarParams = {
      strHash: strHash,
      intIdQr: intIdQr,
      strUsuarioRegitro: usuarioRegistro,
      intTipoRegistro: 1,
      intEstado: 1,
    };
    this.getValidar(datos);
  };

  private procesarRespuestaValidacion = (response: any, mensajeErrorPorDefecto: string) => {
    this.isLoading.set(false);
    if (response && response.count > 0 && response.data && response.data.length > 0) {
      const userData = response.data[0];
      this.User.set(userData);
      this.cargo.set(userData.strCargo || '');
      this.dependencia.set(userData.strDepencia || '');
      this.nombreRol.set(userData.strNombreRol || '');
      this.idRol.set(userData.intIdRol ?? null);
      this.fechaFinCarnet.set(this.formatearFecha(userData.dtFechaFinCarnet));

      // Solo consultar roles si el backend no los devolvió ya unificados
      if (!userData.strCargo && !userData.strDepencia && !userData.strNombreRol && userData.intIdPersona) {
        this.getRoles();
      }
    } else {
      this.errorMessage.set(response?.message || mensajeErrorPorDefecto);
      this.isValid.set(false);
    }
  };

  getValidar = (json: IQrValidarParams) => {
    this.swQr
      .validarQr(json)
      .subscribe({
        next: (response) => {
          this.procesarRespuestaValidacion(
            response,
            'El código QR escaneado no es válido, ha expirado o no está registrado en el sistema.'
          );
        },
        error: () => {
          this.isValid.set(false);
          this.isLoading.set(false);
        },
      });
  };

  validarPorCedula = (cedula: string, usuarioRegistro: number) => {
    this.swQr
      .validarPorCedula({
        strCedula: cedula,
        strUsuarioRegitro: usuarioRegistro,
        intTipoRegistro: 1,
      })
      .subscribe({
        next: (response) => {
          this.procesarRespuestaValidacion(
            response,
            'No se encontró un carnet vigente asociado a esa cédula.'
          );
        },
        error: () => {
          this.errorMessage.set('Error al consultar la cédula en el servidor.');
          this.isValid.set(false);
          this.isLoading.set(false);
        },
      });
  };

  cargarFotoOptimizada = () => {
    if (this.isLoadingFoto() || this.fotoNoDisponible()) return;

    if (this.foto() && this.foto().trim() !== '') {
      this.showModal.set(true);
      return;
    }

    const cedula = this.User()?.strCedula;
    if (!cedula) {
      this.fotoNoDisponible.set(true);
      return;
    }

    this.isLoadingFoto.set(true);
    this.swFoto
      .obtenerFotoOptimizada(cedula, this.User()?.intIdPersona, this.idRol() || this.nombreRol())
      .subscribe({
        next: (blob) => {
          this.isLoadingFoto.set(false);
          if (blob && blob.size > 0) {
            if (this.fotoObjectUrl) {
              URL.revokeObjectURL(this.fotoObjectUrl);
            }
            this.fotoObjectUrl = URL.createObjectURL(blob);
            this.foto.set(this.fotoObjectUrl);
          } else {
            this.fotoNoDisponible.set(true);
          }
        },
        error: () => {
          this.isLoadingFoto.set(false);
          this.fotoNoDisponible.set(true);
        },
      });
  };

  getRoles = () => {
    this.swUser
      .getRolesByUser(this.User().intIdPersona)
      .subscribe((response) => {
        if (response && response.data && response.data.length > 0) {
          this.cargo.set(response.data[0].strCargo);
          this.dependencia.set(response.data[0].strDepencia);
          this.nombreRol.set(response.data[0].strNombre || '');
        }
      });
  };

  private formatearFecha = (fechaIso: string | null | undefined): string => {
    if (!fechaIso) return '';
    const d = new Date(fechaIso);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('es-EC', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  };

  nativage = () => {
    this.router.navigate(['/dashboard/users/lector']);
  };
}

export interface IQrValidarParams {
  strHash: string;
  intIdQr: string;
  strUsuarioRegitro: number;
  intTipoRegistro: number;
  intEstado: number;
}
