import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-termos',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="min-h-screen bg-surface-page text-ink-primary p-4 lg:p-8">
      <div class="max-w-2xl mx-auto bg-surface-card border border-line-subtle rounded-2xl p-6 space-y-5">
        <div class="flex items-center justify-between gap-3">
          <h1 class="text-2xl font-bold text-ink-primary">Termos de Uso</h1>
          <a routerLink="/registrar" class="min-h-[44px] px-3 flex items-center text-sm font-semibold text-accent-purple hover:underline">
            ← Voltar
          </a>
        </div>

        <div class="space-y-4 text-sm text-ink-secondary leading-relaxed">
          <p>
            O <strong class="text-ink-primary">FIT-PA</strong> é uma ferramenta pessoal para registro de treinos, rotinas, peso corporal e métricas de evolução física.
          </p>
          <section class="space-y-1">
            <h2 class="text-base font-bold text-ink-primary">1. Uso Responsável</h2>
            <p>
              As informações, estimativas de recuperação muscular e cálculos de 1RM exibidos no aplicativo têm caráter informativo e não substituem acompanhamento médico, nutricional ou de profissional de Educação Física.
            </p>
          </section>
          <section class="space-y-1">
            <h2 class="text-base font-bold text-ink-primary">2. Conta e Segurança</h2>
            <p>
              Você é responsável pela confidencialidade da sua senha e pelos dispositivos autorizados na seção <em>Sessões Ativas</em> do seu perfil.
            </p>
          </section>
          <section class="space-y-1">
            <h2 class="text-base font-bold text-ink-primary">3. Portabilidade e Exclusão</h2>
            <p>
              Você pode exportar seus dados (CSV/JSON) ou excluir permanentemente sua conta a qualquer momento em <em>Perfil &gt; Dados &amp; Privacidade</em>.
            </p>
          </section>
        </div>
      </div>
    </div>
  `,
})
export class TermosComponent {}
