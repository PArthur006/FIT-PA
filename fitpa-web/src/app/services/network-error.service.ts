import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class NetworkErrorService {
  readonly mensagemErro = signal<string>('');
  private timeoutId: ReturnType<typeof setTimeout> | null = null;

  notificarErro(mensagem: string) {
    this.mensagemErro.set(mensagem);

    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
    }

    this.timeoutId = setTimeout(() => {
      this.mensagemErro.set('');
    }, 5000);
  }

  limparErro() {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
    }
    this.mensagemErro.set('');
  }
}
