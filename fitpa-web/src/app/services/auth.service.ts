import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface LoginCredentials {
  username: string;
  password: string;
  mfaCode: string;
  trustToken: string | null;
}

export interface LoginResponse {
  token: string;
  trustToken: string;
  setupMfaRequired?: boolean;
  temaPreferido?: 'dark' | 'light' | 'system';
}

export interface TokenClaimsUsuario {
  id: number;
  nome: string;
  username: string;
  email: string | null;
}

export interface RegistroPayload {
  nome: string;
  email: string;
  password: string;
}

export interface PerfilUsuario {
  id: number;
  username: string;
  nome?: string;
  email?: string | null;
  isMfaEnabled: boolean;
  temaPreferido?: 'dark' | 'light' | 'system';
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
   * Registro
   * Cria uma nova conta de usuário na API.
   */
  registrar(dados: RegistroPayload): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.apiUrl}/registrar`, dados);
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
   * Verifica se existe token salvo e se ele ainda não expirou (claim exp do JWT).
   */
  estaLogado(): boolean {
    return this.isTokenValido();
  }

  isTokenValido(): boolean {
    const token = this.obterToken();
    if (!token || !this.isBrowser) return false;

    try {
      const partes = token.split('.');
      if (partes.length !== 3) return false;

      const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      if (typeof payload?.exp === 'number') {
        const expMs = payload.exp * 1000;
        if (expMs <= Date.now()) {
          this.sair();
          return false;
        }
      }
      return true;
    } catch {
      this.sair();
      return false;
    }
  }

  /*
   * Claims do JWT
   * Decodifica o payload do token localmente (Nome e E-mail) sem depender de chamada à API.
   */
  obterDadosDoToken(): TokenClaimsUsuario | null {
    const token = this.obterToken();
    if (!token || !this.isBrowser) return null;

    try {
      const partes = token.split('.');
      if (partes.length !== 3) return null;

      const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const claims = JSON.parse(jsonPayload);

      const id = Number(claims['nameid'] ?? claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] ?? 0);
      const nome = claims['unique_name'] ?? claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] ?? '';
      const email = claims['email'] ?? claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ?? null;
      const username = claims['username'] ?? nome;

      return { id, nome, username, email };
    } catch {
      return null;
    }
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

  /*
   * Atualizar Perfil
   * Atualiza nome e e-mail do usuário e retorna um novo JWT com as Claims atualizadas.
   */
  atualizarPerfil(dados: { nome: string; email: string }): Observable<{ mensagem: string; token: string }> {
    return this.http.put<{ mensagem: string; token: string }>(`${this.apiUrl}/perfil`, dados);
  }

  /*
   * Esqueci Minha Senha
   * Solicita geração de token de recuperação de senha (fluxo simulado).
   */
  esqueciSenha(email: string): Observable<{ mensagem: string; token?: string }> {
    return this.http.post<{ mensagem: string; token?: string }>(`${this.apiUrl}/esqueci-senha`, { email });
  }

  /*
   * Redefinir Senha
   * Valida o token de recuperação e grava a nova senha.
   */
  /*
   * Redefinir Senha
   * Valida o token de recuperação e grava a nova senha.
   */
  redefinirSenha(token: string, novaSenha: string): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.apiUrl}/redefinir-senha`, { token, novaSenha });
  }

  /*
   * Preferência de Tema
   * Persiste a escolha de tema (Sistema, Dark ou Light) no banco de dados.
   */
  atualizarTema(tema: 'dark' | 'light' | 'system'): Observable<{ temaPreferido: 'dark' | 'light' | 'system'; mensagem: string }> {
    return this.http.put<{ temaPreferido: 'dark' | 'light' | 'system'; mensagem: string }>(`${this.apiUrl}/tema`, { tema });
  }
}
