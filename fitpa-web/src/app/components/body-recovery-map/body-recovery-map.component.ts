import {
  Component,
  Inject,
  OnInit,
  PLATFORM_ID,
  computed,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  MetricaService,
  RecuperacaoGrupoMuscularDto,
  StatusRecuperacaoMuscular,
} from '../../services/metrica.service';
import {
  BODY_BACK_OUTLINE,
  BODY_BACK_REGIONS,
  BODY_BACK_VIEWBOX,
  BODY_FRONT_OUTLINE,
  BODY_FRONT_REGIONS,
  BODY_FRONT_VIEWBOX,
} from './body-svg-paths';
import { pluralizar, PtBrNumberPipe } from '../../core/format-utils';

@Component({
  selector: 'app-body-recovery-map',
  standalone: true,
  imports: [CommonModule, PtBrNumberPipe],
  templateUrl: './body-recovery-map.component.html',
})
export class BodyRecoveryMapComponent implements OnInit {
  readonly frontViewBox = BODY_FRONT_VIEWBOX;
  readonly backViewBox = BODY_BACK_VIEWBOX;
  readonly frontOutline = BODY_FRONT_OUTLINE;
  readonly backOutline = BODY_BACK_OUTLINE;
  readonly frontRegions = BODY_FRONT_REGIONS;
  readonly backRegions = BODY_BACK_REGIONS;

  readonly grupos = signal<RecuperacaoGrupoMuscularDto[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly chaveSelecionada = signal<string | null>(null);
  readonly vistaMobile = signal<'frente' | 'costas'>('frente');

  readonly mapaGrupos = computed(() => {
    const mapa = new Map<string, RecuperacaoGrupoMuscularDto>();
    for (const g of this.grupos()) {
      mapa.set(g.chave, g);
    }
    return mapa;
  });

  readonly grupoSelecionado = computed<RecuperacaoGrupoMuscularDto | null>(() => {
    const lista = this.grupos();
    if (lista.length === 0) return null;
    const chave = this.chaveSelecionada();
    if (chave) {
      const encontrado = lista.find((g) => g.chave === chave);
      if (encontrado) return encontrado;
    }
    return lista[0];
  });

  readonly resumoContagem = computed(() => {
    const lista = this.grupos();
    return {
      fadigado: lista.filter((g) => g.status === 'fadigado').length,
      recuperando: lista.filter((g) => g.status === 'recuperando').length,
      recuperado: lista.filter((g) => g.status === 'recuperado').length,
      relaxado: lista.filter((g) => g.status === 'relaxado').length,
    };
  });

  private readonly isBrowser: boolean;

  constructor(
    private metricaService: MetricaService,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    if (this.isBrowser) {
      this.carregarRecuperacao();
    }
  }

  carregarRecuperacao(): void {
    this.carregando.set(true);
    this.erro.set('');

    this.metricaService.obterRecuperacaoMuscular().subscribe({
      next: (resp) => {
        const lista = resp?.grupos ?? [];
        this.grupos.set(lista);

        if (!this.chaveSelecionada() && lista.length > 0) {
          // Seleciona inicialmente o grupo mais fadigado (ou o primeiro recuperado)
          const maisFadigado = [...lista]
            .filter((g) => g.status !== 'relaxado')
            .sort((a, b) => a.recuperacaoPercentual - b.recuperacaoPercentual)[0];
          this.chaveSelecionada.set((maisFadigado ?? lista[0]).chave);
        }

        this.carregando.set(false);
      },
      error: (err) => {
        console.error('Erro ao carregar mapa de recuperação muscular:', err);
        this.erro.set('Não foi possível calcular o mapa de recuperação muscular.');
        this.carregando.set(false);
      },
    });
  }

  selecionarGrupo(chave: string | null): void {
    if (!chave) return;
    this.chaveSelecionada.set(chave);
  }

  corDoGrupo(chave: string | null): string {
    if (!chave) return 'currentColor';
    const grupo = this.mapaGrupos().get(chave);
    const status = grupo?.status ?? 'relaxado';
    return this.corPorStatus(status);
  }

  corPorStatus(status: StatusRecuperacaoMuscular): string {
    switch (status) {
      case 'fadigado':
        return '#EF4444'; // Vermelho
      case 'recuperando':
        return '#F59E0B'; // Amarelo / Âmbar
      case 'recuperado':
        return '#10B981'; // Verde Esmeralda
      case 'relaxado':
      default:
        return 'var(--svg-muscle-relaxed)'; // Slate suave no claro, Zinc no escuro
    }
  }

  iconeStatus(status: StatusRecuperacaoMuscular): string {
    switch (status) {
      case 'fadigado':
        return '▲';
      case 'recuperando':
        return '◐';
      case 'recuperado':
        return '✓';
      case 'relaxado':
      default:
        return '○';
    }
  }

  labelStatus(status: StatusRecuperacaoMuscular): string {
    switch (status) {
      case 'fadigado':
        return 'Fadigado';
      case 'recuperando':
        return 'Recuperando';
      case 'recuperado':
        return 'Recuperado';
      case 'relaxado':
      default:
        return 'Relaxado';
    }
  }

  classesBadgeStatus(status: StatusRecuperacaoMuscular): string {
    switch (status) {
      case 'fadigado':
        return 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/35';
      case 'recuperando':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/35';
      case 'recuperado':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/35';
      case 'relaxado':
      default:
        return 'bg-gray-500/15 text-gray-600 dark:text-gray-400 border-gray-500/35';
    }
  }

  formatarSeries(valor: number): string {
    return pluralizar(valor, 'série', 'séries');
  }

  obterStatusVolumeSemanal(series7d: number): {
    faixa: 'abaixo' | 'ideal' | 'elevado';
    label: string;
    classeTexto: string;
    classeBarra: string;
    percentualBarra: number;
  } {
    const s = Math.max(0, Number(series7d) || 0);
    // Escala visual 0..25 séries (marcação 10 = 40%, marcação 20 = 80%)
    const percentualBarra = Math.min(100, Math.round((s / 25) * 100));

    if (s < 10) {
      return {
        faixa: 'abaixo',
        label: 'Abaixo da faixa alvo (10–20)',
        classeTexto: 'text-amber-700 dark:text-amber-400',
        classeBarra: 'bg-amber-500',
        percentualBarra,
      };
    }

    if (s <= 20) {
      return {
        faixa: 'ideal',
        label: 'Na faixa ideal (10–20)',
        classeTexto: 'text-emerald-700 dark:text-emerald-400',
        classeBarra: 'bg-emerald-500',
        percentualBarra,
      };
    }

    return {
      faixa: 'elevado',
      label: 'Volume elevado (>20)',
      classeTexto: 'text-accent-purple',
      classeBarra: 'bg-accent-purple-solid',
      percentualBarra,
    };
  }
}
