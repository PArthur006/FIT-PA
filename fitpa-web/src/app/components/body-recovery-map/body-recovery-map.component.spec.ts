import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { BodyRecoveryMapComponent } from './body-recovery-map.component';
import { MetricaService, RecuperacaoMuscularResponse } from '../../services/metrica.service';

describe('BodyRecoveryMapComponent', () => {
  it('seleciona o grupo mais fadigado inicialmente e mapeia as 4 cores corretamente', () => {
    const mockResp: RecuperacaoMuscularResponse = {
      geradoEmUtc: '2026-12-26T18:00:00Z',
      janelaDias: 14,
      grupos: [
        {
          grupo: 'Peito',
          chave: 'peito',
          recuperacaoPercentual: 100,
          fadigaResidualPercentual: 0,
          status: 'recuperado',
          horasRecuperacaoBase: 72,
          horasRestantesEstimadas: 0,
          ultimoEstimuloData: '2026-12-21',
          ultimoEstimuloTexto: 'há 5 dias',
          seriesUltimoEstimulo: 10,
          seriesUltimos7Dias: 10,
          estimuloApenasAuxiliar: false,
        },
        {
          grupo: 'Costas',
          chave: 'costas',
          recuperacaoPercentual: 28,
          fadigaResidualPercentual: 72,
          status: 'fadigado',
          horasRecuperacaoBase: 72,
          horasRestantesEstimadas: 42,
          ultimoEstimuloData: '2026-12-26',
          ultimoEstimuloTexto: 'hoje',
          seriesUltimoEstimulo: 12,
          seriesUltimos7Dias: 12,
          estimuloApenasAuxiliar: false,
        },
        {
          grupo: 'Bíceps',
          chave: 'biceps',
          recuperacaoPercentual: 62,
          fadigaResidualPercentual: 38,
          status: 'recuperando',
          horasRecuperacaoBase: 48,
          horasRestantesEstimadas: 18,
          ultimoEstimuloData: '2026-12-26',
          ultimoEstimuloTexto: 'hoje',
          seriesUltimoEstimulo: 4,
          seriesUltimos7Dias: 4,
          estimuloApenasAuxiliar: true,
        },
        {
          grupo: 'Tríceps',
          chave: 'triceps',
          recuperacaoPercentual: 100,
          fadigaResidualPercentual: 0,
          status: 'relaxado',
          horasRecuperacaoBase: 48,
          horasRestantesEstimadas: 0,
          ultimoEstimuloData: null,
          ultimoEstimuloTexto: 'sem estímulo há +14 dias',
          seriesUltimoEstimulo: 0,
          seriesUltimos7Dias: 0,
          estimuloApenasAuxiliar: false,
        },
      ],
    };

    const metricaMock = {
      obterRecuperacaoMuscular: vi.fn().mockReturnValue(of(mockResp)),
    };

    TestBed.configureTestingModule({
      imports: [BodyRecoveryMapComponent],
      providers: [{ provide: MetricaService, useValue: metricaMock }],
    });

    const fixture = TestBed.createComponent(BodyRecoveryMapComponent);
    const comp = fixture.componentInstance;
    comp.ngOnInit();

    expect(comp.grupoSelecionado()?.chave).toBe('costas');
    expect(comp.corDoGrupo('costas')).toBe('#EF4444');
    expect(comp.corDoGrupo('biceps')).toBe('#F59E0B');
    expect(comp.corDoGrupo('peito')).toBe('#10B981');
    expect(comp.corDoGrupo('triceps')).toBe('var(--svg-muscle-relaxed)');

    comp.selecionarGrupo('biceps');
    expect(comp.grupoSelecionado()?.chave).toBe('biceps');

    // Valida classificação da faixa semanal de hipertrofia (10–20 séries)
    expect(comp.obterStatusVolumeSemanal(4).faixa).toBe('abaixo');
    expect(comp.obterStatusVolumeSemanal(12).faixa).toBe('ideal');
    expect(comp.obterStatusVolumeSemanal(22).faixa).toBe('elevado');
  });
});
