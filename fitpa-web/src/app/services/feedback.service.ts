import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export const ADMIN_FEEDBACK_EMAIL = 'inuteis06@gmail.com';

export type TipoFeedback = 'Erro' | 'Melhoria' | 'Elogio';

export interface FeedbackCreateDto {
  tipo: TipoFeedback;
  mensagem: string;
  rotaOrigem?: string | null;
}

export interface FeedbackItem {
  id: number;
  usuarioId: number;
  autorNome: string;
  autorEmail?: string | null;
  tipo: TipoFeedback;
  mensagem: string;
  rotaOrigem?: string | null;
  criadoEmUtc: string;
}

@Injectable({
  providedIn: 'root',
})
export class FeedbackService {
  private readonly apiUrl = `${environment.apiUrl}/Feedbacks`;

  readonly modalRapidoAberto = signal(false);
  readonly rotaOrigemModal = signal<string | null>(null);
  readonly feedbackEnviado$ = new Subject<FeedbackItem>();

  constructor(private http: HttpClient) {}

  ehAdmin(email: string | null | undefined): boolean {
    if (!email) return false;
    return email.trim().toLowerCase() === ADMIN_FEEDBACK_EMAIL;
  }

  abrirModalRapido(rotaOrigem?: string): void {
    this.rotaOrigemModal.set(rotaOrigem ?? null);
    this.modalRapidoAberto.set(true);
  }

  fecharModalRapido(): void {
    this.modalRapidoAberto.set(false);
  }

  enviarFeedback(dto: FeedbackCreateDto): Observable<FeedbackItem> {
    return this.http.post<FeedbackItem>(this.apiUrl, dto).pipe(
      tap((criado) => this.feedbackEnviado$.next(criado))
    );
  }

  listarTodosAdmin(): Observable<FeedbackItem[]> {
    return this.http.get<FeedbackItem[]>(this.apiUrl);
  }

  deletarAdmin(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
