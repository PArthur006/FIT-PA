import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Pesagem } from '../models/pesagem.model';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { comCacheSwr, invalidarCacheSwr, invalidarCacheSwrPorPrefixo } from '../core/swr-cache.util';

@Injectable({
  providedIn: 'root',
})
export class PesagemService {
  /*
   * Endpoint base da API
   * Centraliza a URL usada em todas as operações de pesagem.
   */
  private apiUrl = `${environment.apiUrl}/pesagem`;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private chavePesagens(): string | null {
    const uid = this.authService.obterUsuarioId();
    return uid ? `fitpa_swr_${uid}_pesagens` : null;
  }

  private invalidarCache(): void {
    const uid = this.authService.obterUsuarioId();
    invalidarCacheSwr(this.chavePesagens());
    if (uid) {
      invalidarCacheSwrPorPrefixo(`fitpa_swr_${uid}_metricas_historico_`);
    }
  }

  /*
   * Leitura
   * Busca a lista completa de pesagens cadastradas (com cache SWR isolado por usuário).
   */
  getPesagens(): Observable<Pesagem[]> {
    return comCacheSwr(this.chavePesagens(), this.http.get<Pesagem[]>(this.apiUrl));
  }

  /*
   * Criação
   * Envia um novo registro de pesagem para a API.
   */
  registrarPesagem(pesagem: Pesagem): Observable<Pesagem> {
    return this.http.post<Pesagem>(this.apiUrl, pesagem).pipe(tap(() => this.invalidarCache()));
  }

  /*
   * Atualização
   * Substitui os dados de uma pesagem existente pelo ID.
   */
  atualizarPesagem(id: number, pesagem: Pesagem): Observable<Pesagem> {
    return this.http
      .put<Pesagem>(`${this.apiUrl}/${id}`, pesagem)
      .pipe(tap(() => this.invalidarCache()));
  }

  /*
   * Exclusão
   * Remove uma pesagem pelo identificador informado.
   */
  deletarPesagem(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(tap(() => this.invalidarCache()));
  }
}
