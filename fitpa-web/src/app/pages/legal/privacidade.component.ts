import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-privacidade',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="min-h-screen bg-surface-page text-ink-primary p-4 lg:p-8">
      <div class="max-w-2xl mx-auto bg-surface-card border border-line-subtle rounded-2xl p-6 space-y-5">
        <div class="flex items-center justify-between gap-3">
          <h1 class="text-2xl font-bold text-ink-primary">Política de Privacidade (LGPD)</h1>
          <a routerLink="/registrar" class="min-h-[44px] px-3 flex items-center text-sm font-semibold text-accent-purple hover:underline">
            ← Voltar
          </a>
        </div>

        <div class="space-y-4 text-sm text-ink-secondary leading-relaxed">
          <p>
            Em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD), explicamos de forma transparente como seus dados são tratados no <strong class="text-ink-primary">FIT-PA</strong>.
          </p>
          <section class="space-y-1">
            <h2 class="text-base font-bold text-ink-primary">1. Dados Coletados</h2>
            <p>
              Coletamos apenas os dados fornecidos por você: nome, e-mail, senha (armazenada com hash criptográfico BCrypt), rotinas, registros de treino, pesagens e medidas corporais.
            </p>
          </section>
          <section class="space-y-1">
            <h2 class="text-base font-bold text-ink-primary">2. Finalidade e Não Compartilhamento</h2>
            <p>
              Seus dados são utilizados exclusivamente para prover as funcionalidades do aplicativo. Não vendemos nem compartilhamos seus dados pessoais com terceiros para fins publicitários.
            </p>
          </section>
          <section class="space-y-1">
            <h2 class="text-base font-bold text-ink-primary">3. Seus Direitos (Portabilidade e Eliminação)</h2>
            <p>
              Em <em>Perfil &gt; Dados &amp; Privacidade (LGPD)</em>, você pode baixar uma cópia completa dos seus dados em JSON/CSV ou solicitar a exclusão definitiva da sua conta e de todos os registros vinculados.
            </p>
          </section>
        </div>
      </div>
    </div>
  `,
})
export class PrivacidadeComponent {}
