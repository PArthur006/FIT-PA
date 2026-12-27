import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { GamificacaoCardComponent } from './gamificacao-card.component';
import { GamificacaoResumo, GamificacaoService } from '../../services/gamificacao.service';

describe('GamificacaoCardComponent', () => {
  const resumoMock: GamificacaoResumo = {
    saldoCreditos: 260,
    protetoresSequencia: 1,
    maxProtetores: 2,
    custoProtetor: 400,
    sequenciaSemanasAtual: 3,
    recordeSemanas: 5,
    treinosSemanaAtual: 2,
    metaSemanal: 4,
    semanaAtualConcluida: false,
    protetorUsadoNaUltimaSemana: false,
    semanasProtegidas: [],
    ultimasTransacoes: [
      {
        id: 1,
        quantidade: 20,
        tipo: 'TreinoConcluido',
        descricao: 'Treino concluído em 26/12/2026',
        criadoEmUtc: '2026-12-26T18:00:00Z',
      },
    ],
  };

  it('ao abrir o modal em modo sheet, dispara obterResumo exatamente 1 vez (sem loop infinito) e renderiza o conteúdo completo', () => {
    const obterResumoSpy = vi.fn().mockReturnValue(of(resumoMock));

    TestBed.configureTestingModule({
      imports: [GamificacaoCardComponent],
      providers: [
        {
          provide: GamificacaoService,
          useValue: {
            obterResumo: obterResumoSpy,
            comprarProtetor: vi.fn(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(GamificacaoCardComponent);
    fixture.componentRef.setInput('modo', 'sheet');
    fixture.componentRef.setInput('aberto', false);
    fixture.detectChanges();

    // Fechado: nenhuma requisição disparada
    expect(obterResumoSpy).toHaveBeenCalledTimes(0);

    // Ao abrir: dispara exatamente 1 vez e nunca entra em loop
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    fixture.detectChanges();

    expect(obterResumoSpy).toHaveBeenCalledTimes(1);

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Sequência & Créditos');
    expect(texto).toContain('Saldo de créditos');
    expect(texto).toContain('260');
    expect(texto).toContain('Protetores de Sequência');
    expect(texto).toContain('Resgatar Protetor (400 créditos)');
    expect(texto).toContain('Treino concluído em 26/12/2026');
  });
});
