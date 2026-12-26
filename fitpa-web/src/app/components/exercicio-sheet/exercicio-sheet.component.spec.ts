import { TestBed } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ExercicioSheetComponent } from './exercicio-sheet.component';
import { Exercicio } from '../../services/exercicio.service';

describe('ExercicioSheetComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [ExercicioSheetComponent],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('alterna automaticamente entre as 2 fotos a cada 1s quando aberto e permite selecionar frame manual', () => {
    const fixture = TestBed.createComponent(ExercicioSheetComponent);
    const comp = fixture.componentInstance;

    const ex: Exercicio = {
      id: 55,
      nome: 'Tríceps Coice na Polia',
      grupoMuscular: 'Tríceps',
      tipo: 'Musculacao',
      midiaUrls: ['https://example.com/0.jpg', 'https://example.com/1.jpg'],
      instrucoes: ['Incline o tronco.', 'Estenda o cotovelo.', 'Retorne controlado.'],
    };

    comp.exercicio = ex;
    comp.aberto = true;
    comp.ngOnChanges({
      aberto: new SimpleChange(false, true, true),
      exercicio: new SimpleChange(null, ex, true),
    });

    expect(comp.temAlternanciaFotos).toBe(true);
    expect(comp.frameAtual()).toBe(0);

    vi.advanceTimersByTime(1000);
    expect(comp.frameAtual()).toBe(1);

    comp.selecionarFrame(0);
    expect(comp.reproduzindo()).toBe(false);
    expect(comp.frameAtual()).toBe(0);

    vi.advanceTimersByTime(2000);
    expect(comp.frameAtual()).toBe(0);

    comp.ngOnDestroy();
  });
});
