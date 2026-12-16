import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type TipoExercicio = 'Musculacao' | 'Cardio';

export interface Exercicio {
  id: number;
  nome: string;
  grupoMuscular: string;
  tipo: TipoExercicio;
  progressaoInversa?: boolean;
  tags?: string[];
}

export interface ExercicioSimilar extends Exercicio {
  tagsEmComum?: string[];
}

@Injectable({
  providedIn: 'root',
})
export class ExercicioService {
  private apiUrl = `${environment.apiUrl}/Exercicios`;

  constructor(private http: HttpClient) {}

  listarTodos(): Observable<Exercicio[]> {
    return this.http.get<Exercicio[]>(this.apiUrl);
  }

  obterGruposMusculares(): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/grupos`);
  }

  buscarSimilares(exercicioId: number): Observable<ExercicioSimilar[]> {
    return this.http.get<ExercicioSimilar[]>(`${this.apiUrl}/${exercicioId}/similares`);
  }
}
