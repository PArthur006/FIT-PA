import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FeedbackService, TipoFeedback } from '../../services/feedback.service';

@Component({
  selector: 'app-feedback-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './feedback-modal.component.html',
})
export class FeedbackModalComponent {
  readonly tiposFeedback: TipoFeedback[] = ['Erro', 'Melhoria', 'Elogio'];

  tipoSelecionado: TipoFeedback = 'Erro';
  mensagem = '';
  enviando = false;
  enviadoComSucesso = false;
  erro = '';

  constructor(
    public feedbackService: FeedbackService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  aoAlterarTipo(event: Event): void {
    const valor = (event.target as HTMLSelectElement).value as TipoFeedback;
    this.tipoSelecionado = valor;
  }

  aoDigitarMensagem(event: Event): void {
    this.mensagem = (event.target as HTMLTextAreaElement).value;
  }

  fechar(): void {
    if (this.enviando) return;
    this.resetarEstado();
    this.feedbackService.fecharModalRapido();
  }

  enviar(): void {
    const texto = this.mensagem.trim();
    if (texto.length < 3 || this.enviando) {
      this.erro = 'Descreva o feedback com pelo menos 3 caracteres.';
      return;
    }

    this.enviando = true;
    this.erro = '';
    this.cdr.detectChanges();

    const rotaOrigem =
      this.feedbackService.rotaOrigemModal() || this.router.url.split('?')[0] || null;

    this.feedbackService
      .enviarFeedback({
        tipo: this.tipoSelecionado,
        mensagem: texto,
        rotaOrigem,
      })
      .subscribe({
        next: () => {
          this.enviando = false;
          this.enviadoComSucesso = true;
          this.cdr.detectChanges();

          setTimeout(() => {
            this.resetarEstado();
            this.feedbackService.fecharModalRapido();
            this.cdr.detectChanges();
          }, 1300);
        },
        error: (err) => {
          console.error('Erro ao enviar feedback rápido:', err);
          this.enviando = false;
          this.erro = err?.error?.mensagem || 'Não foi possível enviar o feedback agora.';
          this.cdr.detectChanges();
        },
      });
  }

  private resetarEstado(): void {
    this.tipoSelecionado = 'Erro';
    this.mensagem = '';
    this.enviando = false;
    this.enviadoComSucesso = false;
    this.erro = '';
  }
}
