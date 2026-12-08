import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { QrScannerComponent } from '../../../shared/qr-scanner/qr-scanner.component';
import { Router } from '@angular/router';

@Component({
  selector: 'app-pg-lector-qr',
  imports: [
    ToastModule,
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    QrScannerComponent,
  ],
  templateUrl: './pg-lector-qr.component.html',
  styleUrl: './pg-lector-qr.component.css',
  providers: [MessageService],
})
export class PgLectorQrComponent {
  private router = inject(Router);
  private messageService = inject(MessageService);

  cedulaInput = signal<string>('');

  constructor() {}

  onQrScanned(code: string) {
    this.router.navigate(['/dashboard/users/validarQr', code]);
  }

  onCedulaInput(value: string) {
    const soloNumeros = String(value || '').replace(/[^0-9]/g, '');
    this.cedulaInput.set(soloNumeros);
  }

  buscarPorCedula() {
    const cedulaLimpia = this.cedulaInput().replace(/[^0-9]/g, '').trim();
    if (cedulaLimpia.length < 10) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Cédula incompleta',
        detail: 'Ingrese los 10 dígitos de la cédula para validar.',
      });
      return;
    }

    this.router.navigate(['/dashboard/users/validarQr', `CEDULA:${cedulaLimpia}`]);
  }
}
