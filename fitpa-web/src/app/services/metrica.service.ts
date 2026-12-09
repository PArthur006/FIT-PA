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
}
