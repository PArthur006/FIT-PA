import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ExercicioService, Exercicio } from '../../../services/exercicio.service';
import { RotinaService, RotinaCreateDto } from '../../../services/rotina.service';
import { DecimalInputDirective } from '../../../directives/decimal-input.directive';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';

export interface ExercicioRotinaUI {
  exercicio: Exercicio;
  series: number | null;
  duracaoMinutos: number | null;
  distanciaKm: number | null;
  nivel: number | null;
  ordem: number;
}

@Component({
  selector: 'app-rotinas',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DragDropModule, DecimalInputDirective, AppIconComponent],
  templateUrl: './rotinas.component.html',
})
export class RotinasComponent implements OnInit {
  // Modo edição
  rotinaIdEdicao: number | null = null;
  carregandoRotina: boolean = false;
  salvando: boolean = false;

  // Catálogo
  catalogoCompleto: Exercicio[] = [];
  exerciciosFiltrados: Exercicio[] = [];

  // Filtros do modal
  termoPesquisa: string = '';
  grupoSelecionado: string = 'Todos';
  gruposMusculares: string[] = [];

  // Opções de Dia da Semana
  diasDaSemana: string[] = [
    '',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
    'Domingo',
  ];

  // Dados da Rotina
  nomeRotina: string = '';
  diaDaSemana: string = '';
  exerciciosNaRotina: ExercicioRotinaUI[] = [];

  // Controles de UX (Modal)
  isModalBuscaAberto: boolean = false;
  mensagemSucesso: string = '';
  mensagemErro: string = '';

  constructor(
    private exercicioService: ExercicioService,
    private rotinaService: RotinaService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.carregarGruposMusculares();
      this.carregarCatalogo();

      const idParam = this.route.snapshot.paramMap.get('id');
      if (idParam) {
        const id = Number(idParam);
        if (!isNaN(id)) {
          this.rotinaIdEdicao = id;
          this.carregarRotinaParaEdicao(id);
        }
      }
    }
  }

  carregarGruposMusculares() {
    this.exercicioService.obterGruposMusculares().subscribe({
      next: (grupos: string[]) => {
        this.gruposMusculares = grupos;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao buscar grupos musculares:', err);
        this.cdr.detectChanges();
      },
    });
  }

  carregarCatalogo() {
    this.exercicioService.listarTodos().subscribe({
      next: (dados: Exercicio[]) => {
        this.catalogoCompleto = dados;
        this.aplicarFiltros();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar catálogo:', err);
        this.mensagemErro = 'Não foi possível carregar o catálogo de exercícios.';
        this.cdr.detectChanges();
      },
    });
  }

  carregarRotinaParaEdicao(id: number) {
    this.carregandoRotina = true;
    this.rotinaService.obterRotinaPorId(id).subscribe({
      next: (rotina) => {
        this.nomeRotina = rotina.nome;
        this.diaDaSemana = rotina.diaDaSemana ?? '';
        this.exerciciosNaRotina = rotina.exercicios
          .sort((a, b) => a.ordem - b.ordem)
          .map((ex, idx) => {
            const tipo =
              ex.tipo === 'Cardio'
                ? 'Cardio'
                : ex.tipo === 'Isometria'
                  ? 'Isometria'
                  : 'Musculacao';
            const isCardio = tipo === 'Cardio';
            return {
              exercicio: {
                id: ex.exercicioId,
                nome: ex.nomeExercicio,
                grupoMuscular: ex.grupoMuscular,
                tipo,
              },
              series: isCardio ? null : (ex.series ?? 3),
              duracaoMinutos: isCardio ? (ex.duracaoMinutos ?? 20) : null,
              distanciaKm: isCardio ? (ex.distanciaKm ?? null) : null,
              nivel: isCardio ? (ex.nivel ?? null) : null,
              ordem: idx + 1,
            };
          });
        this.carregandoRotina = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar rotina para edição:', err);
        this.mensagemErro = 'Não foi possível carregar os dados da rotina.';
        this.carregandoRotina = false;
        this.cdr.detectChanges();
      },
    });
  }

  // --- Filtros e Modal de Busca ---
  aplicarFiltros() {
    this.exerciciosFiltrados = this.catalogoCompleto.filter((ex) => {
      const batePesquisa = ex.nome.toLowerCase().includes(this.termoPesquisa.toLowerCase());
      const bateGrupo = this.grupoSelecionado === 'Todos' || ex.grupoMuscular === this.grupoSelecionado;
      return batePesquisa && bateGrupo;
    });
  }

  abrirModalBusca() {
    this.isModalBuscaAberto = true;
  }

  fecharModalBusca() {
    this.isModalBuscaAberto = false;
    this.termoPesquisa = '';
    this.aplicarFiltros();
  }

  jaEstaNaRotina(exercicioId: number): boolean {
    return this.exerciciosNaRotina.some((item) => item.exercicio.id === exercicioId);
  }

  selecionarGrupoModal(grupo: string) {
    this.grupoSelecionado = grupo;
    this.aplicarFiltros();
  }

  alternarExercicioDoCatalogo(exercicio: Exercicio) {
    const idx = this.exerciciosNaRotina.findIndex((item) => item.exercicio.id === exercicio.id);
    if (idx >= 0) {
      this.exerciciosNaRotina.splice(idx, 1);
    } else {
      const isCardio = exercicio.tipo === 'Cardio';
      this.exerciciosNaRotina.push({
        exercicio,
        series: isCardio ? null : 3,
        duracaoMinutos: isCardio ? 20 : null,
        distanciaKm: null,
        nivel: null,
        ordem: this.exerciciosNaRotina.length + 1,
      });
    }
    this.sincronizarOrdens();
    this.cdr.detectChanges();
  }

  // --- Manipulação dos Exercícios na Ficha ---
  alterarSeries(index: number, delta: number) {
    const atual = this.exerciciosNaRotina[index].series ?? 3;
    const novo = atual + delta;
    if (novo >= 1 && novo <= 20) {
      this.exerciciosNaRotina[index].series = novo;
    }
  }

  removerExercicio(index: number) {
    this.exerciciosNaRotina.splice(index, 1);
    this.sincronizarOrdens();
    this.cdr.detectChanges();
  }

  aoIniciarArraste(): void {
    if (isPlatformBrowser(this.platformId)) {
      navigator.vibrate?.(15);
    }
  }

  reordenarExercicio(event: CdkDragDrop<ExercicioRotinaUI[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    moveItemInArray(this.exerciciosNaRotina, event.previousIndex, event.currentIndex);
    this.sincronizarOrdens();
    this.cdr.detectChanges();
  }

  private sincronizarOrdens(): void {
    this.exerciciosNaRotina.forEach((item, index) => {
      item.ordem = index + 1;
    });
  }

  // --- Salvamento ---
  salvarRotina() {
    if (!this.nomeRotina.trim() || this.exerciciosNaRotina.length === 0 || this.salvando) return;

    this.salvando = true;
    this.mensagemErro = '';

    const dto: RotinaCreateDto = {
      nome: this.nomeRotina.trim(),
      diaDaSemana: this.diaDaSemana || null,
      exercicios: this.exerciciosNaRotina.map((item, index) => {
        const isCardio = item.exercicio.tipo === 'Cardio';
        return {
          exercicioId: item.exercicio.id,
          series: isCardio ? null : (item.series ?? 3),
          duracaoMinutos: isCardio ? (item.duracaoMinutos ?? null) : null,
          distanciaKm: isCardio ? (item.distanciaKm ?? null) : null,
          nivel: isCardio ? (item.nivel ?? null) : null,
          ordem: item.ordem || index + 1,
        };
      }),
    };

    const operacao$ = this.rotinaIdEdicao
      ? this.rotinaService.atualizarRotina(this.rotinaIdEdicao, dto)
      : this.rotinaService.criarRotina(dto);

    operacao$.subscribe({
      next: () => {
        this.salvando = false;
        this.mensagemSucesso = this.rotinaIdEdicao
          ? 'Rotina atualizada com sucesso!'
          : 'Rotina criada com sucesso!';
        this.cdr.detectChanges();
        setTimeout(() => {
          this.router.navigate(['/rotinas']);
        }, 800);
      },
      error: (err) => {
        console.error('Erro ao salvar rotina:', err);
        this.mensagemErro = 'Erro ao salvar rotina. Verifique os dados e tente novamente.';
        this.salvando = false;
        this.cdr.detectChanges();
      },
    });
  }
}
