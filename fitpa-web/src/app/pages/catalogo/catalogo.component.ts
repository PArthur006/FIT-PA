import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ExercicioService, Exercicio } from '../../services/exercicio.service';
import { RotinaService, RotinaResponseDto } from '../../services/rotina.service';

interface GrupoCatalogo {
  grupo: string;
  exercicios: Exercicio[];
}

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './catalogo.component.html',
})
export class CatalogoComponent implements OnInit {
  catalogoCompleto: Exercicio[] = [];
  exerciciosFiltrados: Exercicio[] = [];
  gruposSegmentados: GrupoCatalogo[] = [];

  termoPesquisa: string = '';
  grupoSelecionado: string = 'Todos';
  gruposMusculares: string[] = [];

  carregando: boolean = false;
  erro: string = '';

  // Modal de detalhes e Cross-reference com Rotinas
  exercicioSelecionado: Exercicio | null = null;
  rotinasUsuario: RotinaResponseDto[] = [];
  rotinasComExercicio: RotinaResponseDto[] = [];
  rotinasDisponiveis: RotinaResponseDto[] = [];
  carregandoRotinas: boolean = false;

  // Fluxo "Adicionar à Rotina"
  mostrarSeletorRotina: boolean = false;
  rotinaSelecionadaId: number | null = null;
  seriesParaAdicionar: number = 3;
  adicionandoARotina: boolean = false;
  erroModal: string = '';

  // Toast verde de sucesso
  toastSucesso: string = '';
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private exercicioService: ExercicioService,
    private rotinaService: RotinaService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.carregarGruposMusculares();
      this.carregarCatalogo();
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
    this.carregando = true;
    this.erro = '';

    this.exercicioService.listarTodos().subscribe({
      next: (dados: Exercicio[]) => {
        this.catalogoCompleto = dados;
        this.aplicarFiltros();
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar catálogo:', err);
        this.erro = 'Não foi possível carregar o catálogo de exercícios.';
        this.carregando = false;
        this.cdr.detectChanges();
      },
    });
  }

  selecionarGrupo(grupo: string) {
    this.grupoSelecionado = grupo;
    this.aplicarFiltros();
  }

  aplicarFiltros() {
    const termo = this.termoPesquisa.trim().toLowerCase();

    this.exerciciosFiltrados = this.catalogoCompleto.filter((ex) => {
      const batePesquisa = !termo || ex.nome.toLowerCase().includes(termo);
      const bateGrupo = this.grupoSelecionado === 'Todos' || ex.grupoMuscular === this.grupoSelecionado;
      return batePesquisa && bateGrupo;
    });

    const mapa = new Map<string, Exercicio[]>();
    for (const ex of this.exerciciosFiltrados) {
      const lista = mapa.get(ex.grupoMuscular) ?? [];
      lista.push(ex);
      mapa.set(ex.grupoMuscular, lista);
    }

    this.gruposSegmentados = Array.from(mapa.entries()).map(([grupo, exercicios]) => ({
      grupo,
      exercicios,
    }));
  }

  // --- Modal e Cross-Reference com Rotinas ---
  abrirDetalhes(exercicio: Exercicio) {
    this.exercicioSelecionado = exercicio;
    this.mostrarSeletorRotina = false;
    this.rotinaSelecionadaId = null;
    this.seriesParaAdicionar = 3;
    this.erroModal = '';
    this.carregarRotinasParaExercicio(exercicio.id);
  }

  fecharDetalhes() {
    if (this.adicionandoARotina) return;
    this.exercicioSelecionado = null;
    this.mostrarSeletorRotina = false;
    this.rotinaSelecionadaId = null;
    this.erroModal = '';
  }

  private carregarRotinasParaExercicio(exercicioId: number) {
    this.carregandoRotinas = true;
    this.erroModal = '';

    this.rotinaService.listarRotinas().subscribe({
      next: (rotinas) => {
        this.rotinasUsuario = rotinas;
        this.atualizarVinculosModal(exercicioId);
        this.carregandoRotinas = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar rotinas no catálogo:', err);
        this.carregandoRotinas = false;
        this.erroModal = 'Não foi possível consultar suas rotinas.';
        this.cdr.detectChanges();
      },
    });
  }

  private atualizarVinculosModal(exercicioId: number) {
    this.rotinasComExercicio = this.rotinasUsuario.filter((r) =>
      r.exercicios.some((e) => e.exercicioId === exercicioId)
    );
    this.rotinasDisponiveis = this.rotinasUsuario.filter(
      (r) => !r.exercicios.some((e) => e.exercicioId === exercicioId)
    );
    this.rotinaSelecionadaId =
      this.rotinasDisponiveis.length > 0 ? this.rotinasDisponiveis[0].id : null;
  }

  obterSeriesNaRotina(rotina: RotinaResponseDto): number {
    if (!this.exercicioSelecionado) return 0;
    const item = rotina.exercicios.find((e) => e.exercicioId === this.exercicioSelecionado!.id);
    return item?.series ?? 0;
  }

  alternarSeletorRotina() {
    this.mostrarSeletorRotina = !this.mostrarSeletorRotina;
    this.erroModal = '';
    if (this.mostrarSeletorRotina && !this.rotinaSelecionadaId && this.rotinasDisponiveis.length > 0) {
      this.rotinaSelecionadaId = this.rotinasDisponiveis[0].id;
    }
  }

  confirmarAdicaoARotina() {
    if (!this.exercicioSelecionado || !this.rotinaSelecionadaId || this.adicionandoARotina) return;

    const rotinaId = Number(this.rotinaSelecionadaId);
    const rotinaAlvo = this.rotinasDisponiveis.find((r) => r.id === rotinaId);
    const exercicio = this.exercicioSelecionado;

    this.adicionandoARotina = true;
    this.erroModal = '';

    this.rotinaService
      .adicionarExercicioARotina(rotinaId, exercicio.id, this.seriesParaAdicionar)
      .subscribe({
        next: () => {
          this.adicionandoARotina = false;
          this.mostrarSeletorRotina = false;
          this.exibirToast(
            `${exercicio.nome} adicionado à rotina "${rotinaAlvo?.nome ?? ''}"!`
          );
          this.carregarRotinasParaExercicio(exercicio.id);
        },
        error: (err) => {
          console.error('Erro ao adicionar exercício à rotina:', err);
          this.adicionandoARotina = false;
          this.erroModal =
            err?.error?.mensagem || 'Não foi possível adicionar o exercício à rotina.';
          this.cdr.detectChanges();
        },
      });
  }

  private exibirToast(mensagem: string) {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.toastSucesso = mensagem;
    this.cdr.detectChanges();

    this.toastTimeout = setTimeout(() => {
      this.toastSucesso = '';
      this.cdr.detectChanges();
    }, 3500);
  }
}
