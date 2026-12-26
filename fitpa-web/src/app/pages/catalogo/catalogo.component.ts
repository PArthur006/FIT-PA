import { Component, OnInit, Inject, Input, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ExercicioService,
  Exercicio,
  TipoExercicio,
} from '../../services/exercicio.service';
import { RotinaService, RotinaResponseDto } from '../../services/rotina.service';
import {
  ExercicioSheetComponent,
  AdicionarExercicioRotinaEvento,
} from '../../components/exercicio-sheet/exercicio-sheet.component';
import { PluralizarPipe } from '../../core/format-utils';

interface GrupoCatalogo {
  grupo: string;
  exercicios: Exercicio[];
}

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [CommonModule, FormsModule, ExercicioSheetComponent, PluralizarPipe],
  templateUrl: './catalogo.component.html',
})
export class CatalogoComponent implements OnInit {
  @Input() embedded = false;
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
  exercicioDemo: Exercicio | null = null;
  rotinasUsuario: RotinaResponseDto[] = [];
  rotinasComExercicio: RotinaResponseDto[] = [];
  rotinasDisponiveis: RotinaResponseDto[] = [];
  carregandoRotinas: boolean = false;

  // Fluxo "Adicionar à Rotina"
  mostrarSeletorRotina: boolean = false;
  rotinaSelecionadaId: number | null = null;
  seriesParaAdicionar: number = 3;
  duracaoParaAdicionar: number | null = 20;
  distanciaParaAdicionar: number | null = null;
  nivelParaAdicionar: number | null = null;
  adicionandoARotina: boolean = false;
  erroModal: string = '';

  // Toast verde de sucesso
  toastSucesso: string = '';
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;

  // Modal de Exercício Customizado (Criar / Editar)
  isModalFormAberto: boolean = false;
  salvandoCustomizado: boolean = false;
  excluindoCustomizado: boolean = false;
  editandoExercicioId: number | null = null;
  formNome: string = '';
  formGrupoMuscular: string = 'Peito';
  formTipo: TipoExercicio = 'Musculacao';
  formProgressaoInversa: boolean = false;
  formTagsTexto: string = '';
  erroForm: string = '';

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

  obterTagDestaqueCard(ex: Exercicio): string | null {
    const tags = ex.tags ?? [];
    const ignorar = ex.grupoMuscular.trim().toLowerCase();
    const util = tags.find((t) => t.trim().toLowerCase() !== ignorar);
    return util ?? null;
  }

  aoAdicionarPeloSheet(ev: AdicionarExercicioRotinaEvento): void {
    this.rotinaSelecionadaId = ev.rotinaId;
    this.seriesParaAdicionar = ev.series;
    this.duracaoParaAdicionar = ev.duracaoMinutos;
    this.distanciaParaAdicionar = ev.distanciaKm;
    this.nivelParaAdicionar = ev.nivel;
    this.confirmarAdicaoARotina();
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
    this.duracaoParaAdicionar = 20;
    this.distanciaParaAdicionar = null;
    this.nivelParaAdicionar = null;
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

  obterResumoNaRotina(rotina: RotinaResponseDto): string {
    if (!this.exercicioSelecionado) return '';
    const item = rotina.exercicios.find((e) => e.exercicioId === this.exercicioSelecionado!.id);
    if (!item) return '';
    if (item.tipo === 'Cardio' || this.exercicioSelecionado.tipo === 'Cardio') {
      return item.duracaoMinutos ? `${item.duracaoMinutos} min` : 'Cardio';
    }
    return `${item.series ?? 3}x`;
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

    const isCardio = exercicio.tipo === 'Cardio';

    this.rotinaService
      .adicionarExercicioARotina(rotinaId, {
        exercicioId: exercicio.id,
        series: isCardio ? null : this.seriesParaAdicionar,
        duracaoMinutos: isCardio ? this.duracaoParaAdicionar : null,
        distanciaKm: isCardio ? this.distanciaParaAdicionar : null,
        nivel: isCardio ? this.nivelParaAdicionar : null,
      })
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

  // --- CRUD de Exercícios Customizados ---
  abrirModalNovoExercicio() {
    this.editandoExercicioId = null;
    this.formNome = '';
    this.formGrupoMuscular = this.gruposMusculares[0] || 'Peito';
    this.formTipo = 'Musculacao';
    this.formProgressaoInversa = false;
    this.formTagsTexto = '';
    this.erroForm = '';
    this.isModalFormAberto = true;
    this.cdr.detectChanges();
  }

  abrirModalEditarCustomizado(ex: Exercicio) {
    this.editandoExercicioId = ex.id;
    this.formNome = ex.nome;
    this.formGrupoMuscular = ex.grupoMuscular;
    this.formTipo = ex.tipo === 'Cardio' ? 'Cardio' : 'Musculacao';
    this.formProgressaoInversa = Boolean(ex.progressaoInversa);
    this.formTagsTexto = (ex.tags ?? []).join(', ');
    this.erroForm = '';
    this.exercicioSelecionado = null;
    this.isModalFormAberto = true;
    this.cdr.detectChanges();
  }

  fecharModalForm() {
    if (this.salvandoCustomizado) return;
    this.isModalFormAberto = false;
    this.erroForm = '';
    this.cdr.detectChanges();
  }

  salvarExercicioCustomizado() {
    const nome = this.formNome.trim();
    const grupo = this.formGrupoMuscular.trim();
    if (nome.length < 2 || grupo.length < 2) {
      this.erroForm = 'Informe nome e grupo muscular (mín. 2 caracteres).';
      return;
    }

    const tags = this.formTagsTexto
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const payload = {
      nome,
      grupoMuscular: grupo,
      tipo: this.formTipo,
      progressaoInversa: this.formTipo === 'Musculacao' && this.formProgressaoInversa,
      tags,
    };

    this.salvandoCustomizado = true;
    this.erroForm = '';
    this.cdr.detectChanges();

    const op$ = this.editandoExercicioId
      ? this.exercicioService.atualizar(this.editandoExercicioId, payload)
      : this.exercicioService.criar(payload);

    op$.subscribe({
      next: () => {
        this.salvandoCustomizado = false;
        this.isModalFormAberto = false;
        this.exibirToast(
          this.editandoExercicioId
            ? 'Exercício customizado atualizado!'
            : 'Exercício customizado criado!'
        );
        this.carregarGruposMusculares();
        this.carregarCatalogo();
      },
      error: (err) => {
        this.salvandoCustomizado = false;
        this.erroForm = err?.error?.mensagem || 'Não foi possível salvar o exercício.';
        this.cdr.detectChanges();
      },
    });
  }

  excluirExercicioCustomizado(ex: Exercicio) {
    if (!ex.customizado || this.excluindoCustomizado) return;
    this.excluindoCustomizado = true;
    this.erroModal = '';
    this.cdr.detectChanges();

    this.exercicioService.deletar(ex.id).subscribe({
      next: () => {
        this.excluindoCustomizado = false;
        this.exercicioSelecionado = null;
        this.exibirToast('Exercício customizado excluído!');
        this.carregarGruposMusculares();
        this.carregarCatalogo();
      },
      error: (err) => {
        this.excluindoCustomizado = false;
        this.erroModal = err?.error?.mensagem || 'Não foi possível excluir o exercício.';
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
