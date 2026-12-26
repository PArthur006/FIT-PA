import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID, ChangeDetectorRef, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import {
  RotinaService,
  RotinaResponseDto,
  RotinaCreateDto,
  RotinaExercicioDto,
} from '../../../services/rotina.service';
import { ExercicioService, Exercicio } from '../../../services/exercicio.service';
import { TreinoService } from '../../../services/treino.service';
import { CatalogoComponent } from '../../catalogo/catalogo.component';
import { PluralizarPipe } from '../../../core/format-utils';
import { ActionSheetComponent, ActionSheetItem } from '../../../components/action-sheet/action-sheet.component';

export type AbaRotinas = 'fichas' | 'catalogo';

export type TemplateId = 'ppl' | 'upper-lower' | 'full-body';

interface TemplateFichaSpec {
  nome: string;
  diaDaSemana: string;
  blocos: { grupos: string[]; quantidade: number; series: number; offset?: number }[];
}

export interface TemplateRotinaInfo {
  id: TemplateId;
  titulo: string;
  subtitulo: string;
  fichasResumo: string;
  badge: string;
  fichas: TemplateFichaSpec[];
}

@Component({
  selector: 'app-lista-rotinas',
  standalone: true,
  imports: [CommonModule, RouterLink, CatalogoComponent, PluralizarPipe, ActionSheetComponent],
  templateUrl: './lista-rotinas.component.html',
})
export class ListaRotinasComponent implements OnInit, OnDestroy {
  readonly abaAtiva = signal<AbaRotinas>('fichas');
  private querySub: Subscription | null = null;

  rotinas: RotinaResponseDto[] = [];
  rotinasExpandidas = new Set<number>();
  rotinaActionSheet: RotinaResponseDto | null = null;

  private readonly nomesDiasSemana = [
    'domingo',
    'segunda-feira',
    'terça-feira',
    'quarta-feira',
    'quinta-feira',
    'sexta-feira',
    'sábado',
  ];
  carregando: boolean = false;
  erro: string = '';
  mensagemSucesso: string = '';

  // Duplicação e Templates Prontos (Onboarding)
  duplicandoId: number | null = null;
  importandoTemplateId: TemplateId | null = null;
  mostrarTemplatesExtras: boolean = false;

  readonly templatesProntos: TemplateRotinaInfo[] = [
    {
      id: 'ppl',
      titulo: 'PPL (Push / Pull / Legs)',
      subtitulo: 'Divisão clássica em 3 treinos para hipertrofia equilibrada.',
      fichasResumo: '3 fichas · Empurrar, Puxar e Pernas',
      badge: 'Mais Popular',
      fichas: [
        {
          nome: 'Push (Peito, Ombro e Tríceps)',
          diaDaSemana: 'Segunda-feira',
          blocos: [
            { grupos: ['peito', 'peitoral'], quantidade: 2, series: 4 },
            { grupos: ['ombro', 'deltoide'], quantidade: 2, series: 3 },
            { grupos: ['triceps'], quantidade: 1, series: 3 },
          ],
        },
        {
          nome: 'Pull (Costas e Bíceps)',
          diaDaSemana: 'Quarta-feira',
          blocos: [
            { grupos: ['costas', 'dorsal'], quantidade: 3, series: 4 },
            { grupos: ['biceps'], quantidade: 2, series: 3 },
          ],
        },
        {
          nome: 'Legs (Pernas e Core)',
          diaDaSemana: 'Sexta-feira',
          blocos: [
            { grupos: ['perna', 'quadriceps', 'coxa', 'gluteo', 'posterior'], quantidade: 4, series: 4 },
            { grupos: ['abdomen', 'core'], quantidade: 1, series: 3 },
          ],
        },
      ],
    },
    {
      id: 'upper-lower',
      titulo: 'Upper / Lower',
      subtitulo: 'Alternância entre superiores e inferiores (ótimo para 4x/sem).',
      fichasResumo: '2 fichas · Superiores e Inferiores',
      badge: 'Equilibrado',
      fichas: [
        {
          nome: 'Upper (Superiores)',
          diaDaSemana: 'Segunda-feira',
          blocos: [
            { grupos: ['peito', 'peitoral'], quantidade: 2, series: 4 },
            { grupos: ['costas', 'dorsal'], quantidade: 2, series: 4 },
            { grupos: ['ombro', 'deltoide'], quantidade: 1, series: 3 },
            { grupos: ['biceps'], quantidade: 1, series: 3 },
            { grupos: ['triceps'], quantidade: 1, series: 3 },
          ],
        },
        {
          nome: 'Lower (Inferiores e Core)',
          diaDaSemana: 'Quarta-feira',
          blocos: [
            { grupos: ['perna', 'quadriceps', 'coxa', 'gluteo', 'posterior'], quantidade: 4, series: 4 },
            { grupos: ['abdomen', 'core'], quantidade: 2, series: 3 },
          ],
        },
      ],
    },
    {
      id: 'full-body',
      titulo: 'Full Body (A / B)',
      subtitulo: 'Corpo inteiro por sessão, ideal para 2x a 3x na semana.',
      fichasResumo: '2 fichas · Full Body A e B',
      badge: 'Iniciante / Prático',
      fichas: [
        {
          nome: 'Full Body A',
          diaDaSemana: 'Segunda-feira',
          blocos: [
            { grupos: ['perna', 'quadriceps', 'coxa'], quantidade: 2, series: 3, offset: 0 },
            { grupos: ['peito', 'peitoral'], quantidade: 1, series: 3, offset: 0 },
            { grupos: ['costas', 'dorsal'], quantidade: 1, series: 3, offset: 0 },
            { grupos: ['ombro', 'deltoide'], quantidade: 1, series: 3, offset: 0 },
            { grupos: ['abdomen', 'core'], quantidade: 1, series: 3, offset: 0 },
          ],
        },
        {
          nome: 'Full Body B',
          diaDaSemana: 'Quinta-feira',
          blocos: [
            { grupos: ['perna', 'posterior', 'gluteo', 'coxa'], quantidade: 2, series: 3, offset: 2 },
            { grupos: ['peito', 'peitoral'], quantidade: 1, series: 3, offset: 1 },
            { grupos: ['costas', 'dorsal'], quantidade: 1, series: 3, offset: 1 },
            { grupos: ['biceps', 'triceps'], quantidade: 1, series: 3, offset: 0 },
            { grupos: ['abdomen', 'core'], quantidade: 1, series: 3, offset: 1 },
          ],
        },
      ],
    },
  ];

  // Modal de confirmação de exclusão
  rotinaParaExcluir: RotinaResponseDto | null = null;
  excluindo: boolean = false;

  constructor(
    private rotinaService: RotinaService,
    private exercicioService: ExercicioService,
    private treinoService: TreinoService,
    private route: ActivatedRoute,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) {}

  get dataSelecionadaIso(): string {
    return this.treinoService.obterDataSelecionada();
  }

  get isDataDiferenteDeHoje(): boolean {
    return this.dataSelecionadaIso !== this.treinoService.obterHojeIso();
  }

  get dataSelecionadaFormatada(): string {
    const partes = this.dataSelecionadaIso.split('-');
    if (partes.length !== 3) return this.dataSelecionadaIso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  ngOnInit() {
    this.querySub = this.route.queryParamMap.subscribe((params) => {
      const tab = (params.get('tab') || '').toLowerCase();
      this.abaAtiva.set(tab === 'catalogo' ? 'catalogo' : 'fichas');
    });

    if (isPlatformBrowser(this.platformId)) {
      this.carregarRotinas();
    }
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }

  selecionarAba(aba: AbaRotinas): void {
    if (this.abaAtiva() === aba) return;
    this.abaAtiva.set(aba);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: aba === 'catalogo' ? 'catalogo' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  carregarRotinas() {
    this.carregando = true;
    this.erro = '';

    this.rotinaService.listarRotinas().subscribe({
      next: (dados) => {
        this.rotinas = dados;
        this.carregando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar rotinas:', err);
        this.erro = 'Não foi possível carregar suas rotinas.';
        this.carregando = false;
        this.cdr.detectChanges();
      },
    });
  }

  iniciarTreinoDeRotina(rotina: RotinaResponseDto) {
    this.router.navigate(['/novo-treino'], {
      queryParams: { rotinaId: rotina.id },
      state: { rotinaBase: rotina },
    });
  }

  editarRotina(rotina: RotinaResponseDto) {
    this.router.navigate(['/editar-rotina', rotina.id]);
  }

  isRotinaDeHoje(rotina: RotinaResponseDto): boolean {
    if (!rotina.diaDaSemana) return false;
    const hojeNome = this.nomesDiasSemana[new Date().getDay()];
    const diaNorm = rotina.diaDaSemana.trim().toLowerCase();
    return diaNorm === hojeNome || diaNorm.startsWith(hojeNome.split('-')[0]);
  }

  totalSeriesRotina(rotina: RotinaResponseDto): number {
    return rotina.exercicios.reduce(
      (acc, ex) => acc + (ex.tipo === 'Cardio' ? 0 : (ex.series ?? 3)),
      0
    );
  }

  isRotinaExpandida(rotinaId: number): boolean {
    return this.rotinasExpandidas.has(rotinaId);
  }

  alternarExpansaoRotina(rotinaId: number): void {
    if (this.rotinasExpandidas.has(rotinaId)) {
      this.rotinasExpandidas.delete(rotinaId);
    } else {
      this.rotinasExpandidas.add(rotinaId);
    }
    this.cdr.detectChanges();
  }

  exerciciosVisiveis(rotina: RotinaResponseDto) {
    return this.isRotinaExpandida(rotina.id) ? rotina.exercicios : rotina.exercicios.slice(0, 3);
  }

  get acoesRotinaSheet(): ActionSheetItem[] {
    return [
      { id: 'editar', label: 'Editar rotina', icon: 'edit' },
      { id: 'duplicar', label: 'Duplicar rotina', icon: 'copy', disabled: this.duplicandoId !== null },
      { id: 'excluir', label: 'Excluir rotina', icon: 'trash', destructive: true },
    ];
  }

  abrirActionSheetRotina(rotina: RotinaResponseDto, event: Event): void {
    event.stopPropagation();
    this.rotinaActionSheet = rotina;
    this.cdr.detectChanges();
  }

  fecharActionSheetRotina(): void {
    this.rotinaActionSheet = null;
    this.cdr.detectChanges();
  }

  aoSelecionarAcaoRotina(acaoId: string): void {
    const rotina = this.rotinaActionSheet;
    if (!rotina) return;
    if (acaoId === 'editar') {
      this.editarRotina(rotina);
    } else if (acaoId === 'duplicar') {
      this.duplicarRotina(rotina);
    } else if (acaoId === 'excluir') {
      this.abrirModalExclusao(rotina);
    }
  }

  duplicarRotina(rotina: RotinaResponseDto) {
    if (this.duplicandoId !== null) return;

    this.duplicandoId = rotina.id;
    this.erro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    const nomeCopia = rotina.nome.endsWith('(Cópia)')
      ? `${rotina.nome} 2`
      : `${rotina.nome} (Cópia)`;

    const dto: RotinaCreateDto = {
      nome: nomeCopia.slice(0, 120),
      diaDaSemana: rotina.diaDaSemana ?? null,
      exercicios: [...rotina.exercicios]
        .sort((a, b) => a.ordem - b.ordem)
        .map((ex, idx) => ({
          exercicioId: ex.exercicioId,
          series: ex.tipo === 'Cardio' ? null : (ex.series ?? 3),
          ordem: idx + 1,
          duracaoMinutos: ex.tipo === 'Cardio' ? (ex.duracaoMinutos ?? null) : null,
          distanciaKm: ex.tipo === 'Cardio' ? (ex.distanciaKm ?? null) : null,
          nivel: ex.tipo === 'Cardio' ? (ex.nivel ?? null) : null,
        })),
    };

    this.rotinaService.criarRotina(dto).subscribe({
      next: () => {
        this.duplicandoId = null;
        this.mensagemSucesso = `Rotina "${nomeCopia}" criada com sucesso!`;
        this.carregarRotinas();
      },
      error: (err) => {
        console.error('Erro ao duplicar rotina:', err);
        this.duplicandoId = null;
        this.erro = 'Não foi possível duplicar a rotina.';
        this.cdr.detectChanges();
      },
    });
  }

  importarTemplate(template: TemplateRotinaInfo) {
    if (this.importandoTemplateId !== null) return;

    this.importandoTemplateId = template.id;
    this.erro = '';
    this.mensagemSucesso = '';
    this.cdr.detectChanges();

    this.exercicioService.listarTodos().subscribe({
      next: (catalogo) => {
        const payloads = this.montarPayloadsTemplate(template, catalogo);
        if (payloads.length === 0) {
          this.importandoTemplateId = null;
          this.erro = 'Não há exercícios suficientes no catálogo para montar este template.';
          this.cdr.detectChanges();
          return;
        }

        forkJoin(payloads.map((dto) => this.rotinaService.criarRotina(dto))).subscribe({
          next: () => {
            this.importandoTemplateId = null;
            this.mostrarTemplatesExtras = false;
            this.mensagemSucesso = `Template "${template.titulo}" importado (${payloads.length} fichas prontas)!`;
            this.carregarRotinas();
          },
          error: (err) => {
            console.error('Erro ao importar template:', err);
            this.importandoTemplateId = null;
            this.erro = 'Não foi possível importar o template agora. Tente novamente.';
            this.cdr.detectChanges();
          },
        });
      },
      error: (err) => {
        console.error('Erro ao carregar catálogo para template:', err);
        this.importandoTemplateId = null;
        this.erro = 'Não foi possível acessar o catálogo de exercícios.';
        this.cdr.detectChanges();
      },
    });
  }

  private montarPayloadsTemplate(
    template: TemplateRotinaInfo,
    catalogo: Exercicio[]
  ): RotinaCreateDto[] {
    const elegiveis = catalogo.filter((e) => e.tipo !== 'Cardio');
    if (elegiveis.length === 0) return [];

    const normalizar = (texto: string) =>
      texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    const payloads: RotinaCreateDto[] = [];

    for (const ficha of template.fichas) {
      const escolhidos: RotinaExercicioDto[] = [];
      const idsUsados = new Set<number>();

      for (const bloco of ficha.blocos) {
        const candidatos = elegiveis.filter((ex) => {
          if (idsUsados.has(ex.id)) return false;
          const grupoNorm = normalizar(ex.grupoMuscular);
          const nomeNorm = normalizar(ex.nome);
          return bloco.grupos.some((g) => grupoNorm.includes(g) || nomeNorm.includes(g));
        });

        const inicio = bloco.offset ? Math.min(bloco.offset, Math.max(0, candidatos.length - 1)) : 0;
        const selecionados = candidatos.slice(inicio, inicio + bloco.quantidade);
        const faltantes = bloco.quantidade - selecionados.length;
        if (faltantes > 0 && inicio > 0) {
          selecionados.push(...candidatos.slice(0, Math.min(faltantes, inicio)));
        }

        for (const ex of selecionados) {
          idsUsados.add(ex.id);
          escolhidos.push({
            exercicioId: ex.id,
            series: bloco.series,
            ordem: escolhidos.length + 1,
          });
        }
      }

      // Fallback caso algum grupo não exista no catálogo: garante ficha válida com exercícios disponíveis
      if (escolhidos.length === 0) {
        for (const ex of elegiveis.slice(0, 4)) {
          escolhidos.push({
            exercicioId: ex.id,
            series: 3,
            ordem: escolhidos.length + 1,
          });
        }
      }

      if (escolhidos.length > 0) {
        payloads.push({
          nome: ficha.nome,
          diaDaSemana: ficha.diaDaSemana,
          exercicios: escolhidos,
        });
      }
    }

    return payloads;
  }

  abrirModalExclusao(rotina: RotinaResponseDto) {
    this.rotinaParaExcluir = rotina;
  }

  fecharModalExclusao() {
    if (this.excluindo) return;
    this.rotinaParaExcluir = null;
  }

  confirmarExclusao() {
    if (!this.rotinaParaExcluir) return;

    const id = this.rotinaParaExcluir.id;
    this.excluindo = true;

    this.rotinaService.deletarRotina(id).subscribe({
      next: () => {
        this.rotinas = this.rotinas.filter((r) => r.id !== id);
        this.excluindo = false;
        this.rotinaParaExcluir = null;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao excluir rotina:', err);
        this.erro = 'Erro ao excluir a rotina. Tente novamente.';
        this.excluindo = false;
        this.rotinaParaExcluir = null;
        this.cdr.detectChanges();
      },
    });
  }
}
