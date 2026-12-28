import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ExercicioRotinaUI, RotinasComponent } from './rotinas.component';
import { ExercicioService } from '../../../services/exercicio.service';
import { RotinaCreateDto, RotinaService } from '../../../services/rotina.service';

describe('RotinasComponent (Drag & Drop de exercícios)', () => {
  it('reordena a lista via CdkDragDrop e recalcula o campo ordem (1-based) ao salvar', () => {
    const criarRotinaSpy = vi.fn().mockReturnValue(of({ id: 10, mensagem: 'ok' }));

    TestBed.configureTestingModule({
      imports: [RotinasComponent],
      providers: [
        provideRouter([]),
        {
          provide: ExercicioService,
          useValue: {
            obterGruposMusculares: vi.fn().mockReturnValue(of(['Peito', 'Costas', 'Pernas'])),
            listarTodos: vi.fn().mockReturnValue(of([])),
          },
        },
        {
          provide: RotinaService,
          useValue: {
            obterRotinaPorId: vi.fn(),
            criarRotina: criarRotinaSpy,
            atualizarRotina: vi.fn(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(RotinasComponent);
    const comp = fixture.componentInstance;

    comp.nomeRotina = 'Treino A';
    comp.exerciciosNaRotina = [
      {
        exercicio: { id: 101, nome: 'Supino Reto', grupoMuscular: 'Peito', tipo: 'Musculacao' },
        series: 4,
        duracaoMinutos: null,
        distanciaKm: null,
        nivel: null,
        ordem: 1,
      },
      {
        exercicio: { id: 102, nome: 'Agachamento', grupoMuscular: 'Pernas', tipo: 'Musculacao' },
        series: 4,
        duracaoMinutos: null,
        distanciaKm: null,
        nivel: null,
        ordem: 2,
      },
      {
        exercicio: { id: 103, nome: 'Remada Curvada', grupoMuscular: 'Costas', tipo: 'Musculacao' },
        series: 3,
        duracaoMinutos: null,
        distanciaKm: null,
        nivel: null,
        ordem: 3,
      },
    ];

    // Arrasta o 3º item (index 2: Remada Curvada) para a 1ª posição (index 0)
    const dropEvent = {
      previousIndex: 2,
      currentIndex: 0,
    } as CdkDragDrop<ExercicioRotinaUI[]>;

    comp.reordenarExercicio(dropEvent);

    expect(comp.exerciciosNaRotina.map((x) => x.exercicio.id)).toEqual([103, 101, 102]);
    expect(comp.exerciciosNaRotina.map((x) => x.ordem)).toEqual([1, 2, 3]);

    // Garante que o DTO enviado no salvamento respeita a nova ordem
    comp.salvarRotina();
    expect(criarRotinaSpy).toHaveBeenCalledTimes(1);
    const payload = criarRotinaSpy.mock.calls[0][0] as RotinaCreateDto;
    expect(payload.exercicios.map((e) => ({ id: e.exercicioId, ordem: e.ordem }))).toEqual([
      { id: 103, ordem: 1 },
      { id: 101, ordem: 2 },
      { id: 102, ordem: 3 },
    ]);
  });
});
