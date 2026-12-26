import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { comCacheSwr } from '../core/swr-cache.util';

export interface TreinoDiaMetrica {
  data: string; // YYYY-MM-DD
  quantidadeTreinos: number;
  volumeTotalKg: number;
  totalSeries: number;
  minutosCardio: number;
}

export interface VolumeTreinoMetrica {
  treinoId: number;
  data: string; // YYYY-MM-DD
  volumeTotalKg: number;
  totalExercicios: number;
  totalSeries: number;
  minutosCardio: number;
}

export interface MetricasHistoricoResponse {
  totalTreinos: number;
  treinosNaSemana: number;
  treinosNoMes: number;
  sequenciaAtualDias: number;
  maiorSequenciaDias: number;
  metaSemanalTreinos?: number;
  treinosSemanaCalendario?: number;
  metaSemanalAtingida?: boolean;
  semanasConsecutivasMeta?: number;
  maiorSequenciaSemanasMeta?: number;
  volumeTotalHistoricoKg: number;
  volumeSemanaKg: number;
  volumeMesKg: number;
  pesoAtualKg: number | null;
  pesoInicialKg: number | null;
  variacaoPesoKg: number | null;
  datasTreinadas: string[];
  treinosPorDia: TreinoDiaMetrica[];
  volumePorTreino: VolumeTreinoMetrica[];
}

export interface ExercicioPraticadoResumo {
  exercicioId: number;
  nome: string;
  grupoMuscular: string;
  tipo: 'Musculacao' | 'Cardio';
  progressaoInversa: boolean;
  prKg: number;
  melhorDistanciaKm?: number | null;
  melhorNivel?: number | null;
  melhorDuracaoMinutos?: number | null;
  totalSessoes: number;
}

export interface ExercicioProgressaoPonto {
  data: string; // YYYY-MM-DD
  cargaMaximaKg: number;
  tonagemKg: number;
  oneRmEstimadoKg?: number;
  totalSeries: number;
  duracaoMinutos?: number | null;
  distanciaKm?: number | null;
  nivel?: number | null;
}

export interface ExercicioProgressaoResponse {
  exercicioId: number;
  nomeExercicio: string;
  grupoMuscular: string;
  tipo: 'Musculacao' | 'Cardio';
  progressaoInversa: boolean;
  prHistoricoKg: number;
  dataPrHistorico: string | null;
  ultimoPesoMaximoKg: number;
  ultimaTonagemKg: number;
  melhorOneRmEstimadoKg?: number;
  melhorDistanciaKm?: number | null;
  dataMelhorDistancia?: string | null;
  melhorNivel?: number | null;
  melhorDuracaoMinutos?: number | null;
  ultimaDistanciaKm?: number | null;
  ultimoNivel?: number | null;
  ultimaDuracaoMinutos?: number | null;
  totalSessoes: number;
  pontos: ExercicioProgressaoPonto[];
}

export interface VolumeGrupoMuscularDto {
  grupoMuscular: string;
  seriesValidas: number;
  volumeTotalKg: number;
  metaMinimaSeries: number;
  metaMaximaSeries: number;
  status: 'Abaixo' | 'Ideal' | 'Alto';
}

export type StatusRecuperacaoMuscular = 'fadigado' | 'recuperando' | 'recuperado' | 'relaxado';

export interface RecuperacaoGrupoMuscularDto {
  grupo: string;
  chave: string;
  recuperacaoPercentual: number;
  fadigaResidualPercentual: number;
  status: StatusRecuperacaoMuscular;
  horasRecuperacaoBase: number;
  horasRestantesEstimadas: number;
  ultimoEstimuloData: string | null;
  ultimoEstimuloTexto: string;
  seriesUltimoEstimulo: number;
  seriesUltimos7Dias: number;
  estimuloApenasAuxiliar: boolean;
}

export interface RecuperacaoMuscularResponse {
  geradoEmUtc: string;
  janelaDias: number;
  grupos: RecuperacaoGrupoMuscularDto[];
}

@Injectable({
  providedIn: 'root',
})
export class MetricaService {
  private apiUrl = `${environment.apiUrl}/Metricas`;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  obterHistorico(dias: number = 112): Observable<MetricasHistoricoResponse> {
    const uid = this.authService.obterUsuarioId();
    const chave = uid ? `fitpa_swr_${uid}_metricas_historico_${dias}` : null;
    return comCacheSwr(
      chave,
      this.http.get<MetricasHistoricoResponse>(`${this.apiUrl}/historico`, {
        params: { dias: dias.toString() },
      })
    );
  }

  obterExerciciosPraticados(): Observable<ExercicioPraticadoResumo[]> {
    const uid = this.authService.obterUsuarioId();
    const chave = uid ? `fitpa_swr_${uid}_metricas_exercicios_praticados` : null;
    return comCacheSwr(
      chave,
      this.http.get<ExercicioPraticadoResumo[]>(`${this.apiUrl}/exercicios-praticados`)
    );
  }

  obterProgressaoExercicio(exercicioId: number): Observable<ExercicioProgressaoResponse> {
    return this.http.get<ExercicioProgressaoResponse>(`${this.apiUrl}/exercicio/${exercicioId}`);
  }

  obterVolumeSemanal(dias: number = 7): Observable<VolumeGrupoMuscularDto[]> {
    const uid = this.authService.obterUsuarioId();
    const chave = uid ? `fitpa_swr_${uid}_metricas_volume_semanal_${dias}` : null;
    return comCacheSwr(
      chave,
      this.http.get<VolumeGrupoMuscularDto[]>(`${this.apiUrl}/volume-semanal`, {
        params: { dias: dias.toString() },
      })
    );
  }

  obterRecuperacaoMuscular(): Observable<RecuperacaoMuscularResponse> {
    const uid = this.authService.obterUsuarioId();
    const chave = uid ? `fitpa_swr_${uid}_metricas_recuperacao_muscular` : null;
    return comCacheSwr(
      chave,
      this.http.get<RecuperacaoMuscularResponse>(`${this.apiUrl}/recuperacao-muscular`)
    );
  }

  exportarPesagemCsv(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/exportar/pesagem`, { responseType: 'blob' });
  }

  exportarTreinosCsv(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/exportar/treinos`, { responseType: 'blob' });
  }

  exportarPrsCsv(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/exportar/prs`, { responseType: 'blob' });
  }

  baixarArquivo(blob: Blob, nomeArquivo: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const csvBlob = new Blob([blob], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(csvBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Aguarda o gerenciador de downloads do navegador/PWA ler o Blob antes de revogar a URL
    setTimeout(() => {
      window.URL.revokeObjectURL(url);
    }, 10000);
  }
}
