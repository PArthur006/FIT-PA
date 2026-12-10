import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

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
  prKg: number;
  totalSessoes: number;
}

export interface ExercicioProgressaoPonto {
  data: string; // YYYY-MM-DD
  cargaMaximaKg: number;
  tonagemKg: number;
  totalSeries: number;
}

export interface ExercicioProgressaoResponse {
  exercicioId: number;
  nomeExercicio: string;
  grupoMuscular: string;
  prHistoricoKg: number;
  dataPrHistorico: string | null;
  ultimoPesoMaximoKg: number;
  ultimaTonagemKg: number;
  totalSessoes: number;
  pontos: ExercicioProgressaoPonto[];
}

@Injectable({
  providedIn: 'root',
})
export class MetricaService {
  private apiUrl = `${environment.apiUrl}/Metricas`;

  constructor(private http: HttpClient) {}

  obterHistorico(dias: number = 112): Observable<MetricasHistoricoResponse> {
    return this.http.get<MetricasHistoricoResponse>(`${this.apiUrl}/historico`, {
      params: { dias: dias.toString() },
    });
  }

  obterExerciciosPraticados(): Observable<ExercicioPraticadoResumo[]> {
    return this.http.get<ExercicioPraticadoResumo[]>(`${this.apiUrl}/exercicios-praticados`);
  }

  obterProgressaoExercicio(exercicioId: number): Observable<ExercicioProgressaoResponse> {
    return this.http.get<ExercicioProgressaoResponse>(`${this.apiUrl}/exercicio/${exercicioId}`);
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
