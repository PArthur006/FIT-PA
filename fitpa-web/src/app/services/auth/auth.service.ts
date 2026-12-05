import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LoginCredentials {
  username: string;
  password: string;
  mfaCode: string;
  trustToken: string | null;
}

export interface LoginResponse {
  token: string;
  trustToken: string;
}

export interface PerfilUsuario {
  id: number;
  username: string;
  isMfaEnabled: boolean;
}

export interface MfaGerarResponse {
  mensagem: string;
  qrCodeUri: string;
  chaveManual: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private apiUrl = `${environment.apiUrl}/Auth`;
  private isBrowser: boolean;

  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) platformId: Object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  /*
   * Login
   * Envia as credenciais para a API e inicia a autenticação.
   */
  login(credenciais: LoginCredentials): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credenciais);
  }

  /*
   * Token JWT
   * Salva o token principal no localStorage do navegador.
   */
  salvarToken(token: string) {
    if (this.isBrowser) {
      localStorage.setItem('jwt_token', token);
    }
  }

  /*
   * Token JWT
   * Recupera o token principal salvo no localStorage.
   */
  obterToken(): string | null {
    if (this.isBrowser) {
      return localStorage.getItem('jwt_token');
    }
    return null;
  }

  /*
   * Sessão
   * Remove o token principal do localStorage ao sair.
   */
  sair() {
    if (this.isBrowser) {
      localStorage.removeItem('jwt_token');
    }
  }

  /*
   * Sessão
   * Verifica se existe token salvo para indicar autenticação ativa.
   */
  estaLogado(): boolean {
    return this.obterToken() !== null;
  }

  /*
   * Trust Token
   * Salva o token de confiança usado no fluxo de MFA.
   */
  salvarTrustToken(token: string) {
    if (this.isBrowser) {
      localStorage.setItem('mfa_trust_token', token);
    }
  }

  /*
   * Trust Token
   * Recupera o token de confiança salvo no localStorage.
   */
  obterTrustToken(): string | null {
    if (this.isBrowser) {
      return localStorage.getItem('mfa_trust_token');
    }
    return null;
  }

  /*
   * Perfil do Usuário
   * Busca os dados básicos do usuário autenticado e status do MFA.
   */
  obterPerfil(): Observable<PerfilUsuario> {
    return this.http.get<PerfilUsuario>(`${this.apiUrl}/me`);
  }

  /*
   * Gerar MFA
   * Solicita ao back-end a geração da chave TOTP e URI do QR Code.
   */
  gerarMfa(): Observable<MfaGerarResponse> {
    return this.http.post<MfaGerarResponse>(`${this.apiUrl}/mfa/gerar`, {});
  }

  /*
   * Ativar MFA
   * Confirma o código TOTP de 6 dígitos para ativar o 2FA na conta.
   */
  ativarMfa(codigo: string): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.apiUrl}/mfa/ativar`, { codigo });
  }
}
