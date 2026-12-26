import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ColdStartService {
  private pendentes = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly servidorAcordando = signal(false);

  iniciarRequisicao(): void {
    this.pendentes++;
    if (this.pendentes === 1 && !this.timer) {
      this.timer = setTimeout(() => {
        if (this.pendentes > 0) {
          this.servidorAcordando.set(true);
        }
      }, 3000);
    }
  }

  finalizarRequisicao(): void {
    this.pendentes = Math.max(0, this.pendentes - 1);
    if (this.pendentes === 0) {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.servidorAcordando.set(false);
    }
  }
}
