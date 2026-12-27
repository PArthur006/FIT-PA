import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { limparTodoCacheSwr } from '../core/swr-cache.util';

export interface LoginCredentials {
  username: string;
  password: string;
  mfaCode: string;
  trustToken: string | null;
}

export type SexoUsuario = 'Masculino' | 'Feminino' | 'Outro' | 'PrefiroNaoInformar';
export type AvatarTipo = 'inicial' | 'icone';

export interface LoginResponse {
  token: string;
  refreshToken?: string;
  trustToken: string;
  setupMfaRequired?: boolean;
  temaPreferido?: 'dark' | 'light' | 'system';
  avatarTipo?: AvatarTipo;
  avatarValor?: string;
}

export interface SessaoAtiva {
  id: number;
  dispositivo: string;
  criadoEmUtc: string;
  expiraEmUtc: string;
  isAtual?: boolean;
}

export interface TokenClaimsUsuario {
  id: number;
  nome: string;
  username: string;
  email: string | null;
  isAdmin: boolean;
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
  isAdmin?: boolean;
  temaPreferido?: 'dark' | 'light' | 'system';
  metaSemanalTreinos?: number;
  dataNascimento?: string | null;
  sexo?: SexoUsuario | null;
  avatarTipo?: AvatarTipo;
  avatarValor?: string;
}

export interface AtualizarPerfilPayload {
  nome: string;
  email: string;
  dataNascimento?: string | null;
  sexo?: SexoUsuario | null;
  avatarTipo?: AvatarTipo;
  avatarValor?: string;
}

export interface AtualizarPerfilResponse {
  mensagem: string;
  token: string;
  dataNascimento?: string | null;
  sexo?: SexoUsuario | null;
  avatarTipo?: AvatarTipo;
  avatarValor?: string;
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

  salvarRefreshToken(token: string) {
    if (this.isBrowser && token) {
      localStorage.setItem('refresh_token', token);
    }
  }

  obterRefreshToken(): string | null {
    if (this.isBrowser) {
      return localStorage.getItem('refresh_token');
    }
    return null;
  }

  /*
   * Sessão
   * Revoga o refresh token no back-end (best-effort) e remove os tokens do localStorage ao sair.
   */
  sair(notificarServidor: boolean = true) {
    if (!this.isBrowser) return;

    const refreshToken = this.obterRefreshToken();
    const accessToken = this.obterToken();

    if (notificarServidor && refreshToken && accessToken) {
      this.http
        .post(
          `${this.apiUrl}/logout`,
          { refreshToken },
          { headers: { Authorization: `Bearer ${accessToken}` } }
        )
        .subscribe({ error: () => {} });
    }

    localStorage.removeItem('jwt_token');
    localStorage.removeItem('refresh_token');
    limparTodoCacheSwr();
  }

  obterUsuarioId(): number | null {
    const dados = this.obterDadosDoToken();
    return dados && dados.id > 0 ? dados.id : null;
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

    const payload = this.decodificarPayloadJwt(token);
    if (!payload) {
      this.sair();
      return false;
    }

    if (typeof payload['exp'] === 'number') {
      const expMs = payload['exp'] * 1000;
      if (expMs <= Date.now()) {
        // Se houver refresh_token salvo, permite abrir o app e rotacionar silenciosamente no interceptor
        if (this.obterRefreshToken()) {
          return true;
        }
        this.sair();
        return false;
      }
    }

    return true;
  }

  /*
   * Claims do JWT
   * Decodifica o payload do token localmente (Nome e E-mail) sem depender de chamada à API.
   */
  obterDadosDoToken(): TokenClaimsUsuario | null {
    const token = this.obterToken();
    if (!token || !this.isBrowser) return null;

    const claims = this.decodificarPayloadJwt(token);
    if (!claims) return null;

    const id = Number(
      claims['nameid'] ?? claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] ?? 0
    );
    const nome = String(
      claims['unique_name'] ?? claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] ?? ''
    );
    const emailRaw =
      claims['email'] ?? claims['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ?? null;
    const email = typeof emailRaw === 'string' ? emailRaw : null;
    const username = String(claims['username'] ?? nome);
    const roleRaw =
      claims['role'] ?? claims['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'];
    const isAdmin =
      claims['is_admin'] === 'true' ||
      claims['is_admin'] === true ||
      roleRaw === 'Admin' ||
      (Array.isArray(roleRaw) && roleRaw.includes('Admin'));

    return { id, nome, username, email, isAdmin };
  }

  private decodificarPayloadJwt(token: string): Record<string, unknown> | null {
    try {
      const partes = token.split('.');
      if (partes.length !== 3) return null;

      const base64Url = partes[1].replace(/-/g, '+').replace(/_/g, '/');
      const padding = (4 - (base64Url.length % 4)) % 4;
      const base64 = base64Url + '='.repeat(padding);
      const binString = atob(base64);
      const jsonPayload = decodeURIComponent(
        binString
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload) as Record<string, unknown>;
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
   * Atualiza nome, e-mail, dados opcionais e preferências de avatar do usuário.
   */
  atualizarPerfil(dados: AtualizarPerfilPayload): Observable<AtualizarPerfilResponse> {
    return this.http.put<AtualizarPerfilResponse>(`${this.apiUrl}/perfil`, dados);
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

  atualizarMetaSemanal(metaSemanalTreinos: number): Observable<{ metaSemanalTreinos: number; mensagem: string }> {
    return this.http.put<{ metaSemanalTreinos: number; mensagem: string }>(`${this.apiUrl}/meta-semanal`, {
      metaSemanalTreinos,
    });
  }

  renovarToken(refreshToken: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/refresh`, { refreshToken });
  }

  listarSessoes(): Observable<SessaoAtiva[]> {
    const refresh = this.obterRefreshToken();
    const headers = refresh ? { 'X-Refresh-Token': refresh } : undefined;
    return this.http.get<SessaoAtiva[]>(`${this.apiUrl}/sessoes`, { headers });
  }

  revogarSessao(id: number): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/sessoes/${id}`);
  }

  revogarTodasSessoes(): Observable<{ mensagem: string }> {
    return this.http.post<{ mensagem: string }>(`${this.apiUrl}/sessoes/revogar-todas`, {});
  }

  /*
   * LGPD — Portabilidade (Backup Completo JSON)
   */
  exportarDadosLgpd(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/exportar-dados`, { responseType: 'blob' });
  }

  /*
   * LGPD — Exclusão Permanente da Conta (requer senha atual)
   */
  excluirConta(senhaAtual: string): Observable<{ mensagem: string }> {
    return this.http.delete<{ mensagem: string }>(`${this.apiUrl}/conta`, {
      body: { senhaAtual },
    });
  }
}
