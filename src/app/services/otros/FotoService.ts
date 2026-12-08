import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class FotoService {
  private _http = inject(HttpClient);

  consultarEstudiante = (cedula: string) => {
    return this._http.get(`${environment.FOTO_ACADEMICO}/${cedula}`);
  };
  consultarAdministrativo = (per_id: number) => {
    return this._http.get(`${environment.FOTO_TTHH}/${per_id}`);
  };
  consultarDinardap = (cedula: string) => {
    return this._http.get<any>(`https://apigestioncupos.espoch.edu.ec/wsservicioscupos/procesosdinardap/ObtenerFotoPersona/${cedula}`);
  };

  obtenerFotoOptimizada = (
    cedula: string,
    perId?: number | string | null,
    rol?: number | string | null
  ) => {
    let params = new HttpParams();
    if (perId !== undefined && perId !== null && String(perId).trim() !== '') {
      params = params.set('perId', String(perId));
    }
    if (rol !== undefined && rol !== null && String(rol).trim() !== '') {
      params = params.set('rol', String(rol));
    }
    const cedulaLimpia = String(cedula || '').replace(/-/g, '').trim();
    return this._http.get(
      `${environment.SERVICIO_WEB}/carnet/foto_optimizada/${cedulaLimpia}`,
      { params, responseType: 'blob' }
    );
  };
}
