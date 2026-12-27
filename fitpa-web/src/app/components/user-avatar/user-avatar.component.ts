import { Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type AvatarTipo = 'inicial' | 'icone';

export interface AvatarCorOpcao {
  hex: string;
  nome: string;
}

export interface AvatarIconeOpcao {
  id: string;
  nome: string;
}

export const AVATAR_CORES: readonly AvatarCorOpcao[] = [
  { hex: '#9333EA', nome: 'Roxo' },
  { hex: '#4F46E5', nome: 'Índigo' },
  { hex: '#0E7490', nome: 'Ciano' },
  { hex: '#047857', nome: 'Esmeralda' },
  { hex: '#B45309', nome: 'Âmbar' },
  { hex: '#BE185D', nome: 'Rosa' },
  { hex: '#DC2626', nome: 'Coral' },
  { hex: '#334155', nome: 'Grafite' },
];

export const AVATAR_ICONES: readonly AvatarIconeOpcao[] = [
  { id: 'haltere', nome: 'Haltere' },
  { id: 'fogo', nome: 'Fogo' },
  { id: 'raio', nome: 'Raio' },
  { id: 'coroa', nome: 'Coroa' },
  { id: 'alvo', nome: 'Alvo' },
  { id: 'foguete', nome: 'Foguete' },
  { id: 'escudo', nome: 'Escudo' },
  { id: 'trofeu', nome: 'Troféu' },
];

const CORES_VALIDAS_SET = new Set(AVATAR_CORES.map((c) => c.hex.toUpperCase()));
const ICONES_VALIDOS_SET = new Set(AVATAR_ICONES.map((i) => i.id));

@Component({
  selector: 'app-user-avatar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      [ngClass]="classesContainer()"
      [style.backgroundColor]="corFundo()"
      role="img"
      [attr.aria-label]="ariaLabel()"
      class="rounded-full flex items-center justify-center shrink-0 select-none transition-colors duration-200"
    >
      @if (tipoNormalizado() === 'icone') {
        @switch (iconeNormalizado()) {
          @case ('fogo') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3c.5 3-2 4.5-2 7.5a3.5 3.5 0 007 0c0-1.5-.6-2.8-1.5-3.8C17.8 8 19 10.6 19 13a7 7 0 11-14 0c0-4.2 3.2-7.4 7-10z" />
            </svg>
          }
          @case ('raio') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
            </svg>
          }
          @case ('coroa') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 17l2-9 4.5 4L12 5l2.5 7L19 8l2 9H3z" />
            </svg>
          }
          @case ('alvo') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="5" />
              <circle cx="12" cy="12" r="1.5" fill="currentColor" />
            </svg>
          }
          @case ('foguete') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09zM12 15l-3-3a22 22 0 012-3.95A12.88 12.88 0 0122 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 01-4 2z" />
            </svg>
          }
          @case ('escudo') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 4.5-3 8.2-7 9-4-.8-7-4.5-7-9V7l7-4z" />
            </svg>
          }
          @case ('trofeu') {
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8m-4-4v4m-5-16h10v4a5 5 0 01-10 0V5zm0 2H4a2 2 0 002 2h1m10-2h3a2 2 0 01-2 2h-1" />
            </svg>
          }
          @default {
            <!-- haltere -->
            <svg xmlns="http://www.w3.org/2000/svg" [ngClass]="classesIcone()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
            </svg>
          }
        }
      } @else {
        <span class="font-bold uppercase text-white leading-none">{{ inicial() }}</span>
      }
    </div>
  `,
})
export class UserAvatarComponent {
  readonly nome = input<string | null | undefined>('');
  readonly avatarTipo = input<AvatarTipo | string | null | undefined>('inicial');
  readonly avatarValor = input<string | null | undefined>('#9333EA');
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  readonly tipoNormalizado = computed<AvatarTipo>(() =>
    this.avatarTipo()?.toLowerCase() === 'icone' ? 'icone' : 'inicial'
  );

  readonly corFundo = computed<string | null>(() => {
    if (this.tipoNormalizado() === 'icone') return null;
    const raw = (this.avatarValor() ?? '').trim().toUpperCase();
    return CORES_VALIDAS_SET.has(raw) ? raw : '#9333EA';
  });

  readonly iconeNormalizado = computed<string>(() => {
    const raw = (this.avatarValor() ?? '').trim().toLowerCase();
    return ICONES_VALIDOS_SET.has(raw) ? raw : 'haltere';
  });

  readonly inicial = computed<string>(() => {
    const texto = (this.nome() ?? '').trim();
    return texto.length > 0 ? texto.charAt(0).toUpperCase() : '?';
  });

  readonly classesContainer = computed<string>(() => {
    const tam =
      this.size() === 'sm'
        ? 'w-10 h-10 text-base'
        : this.size() === 'lg'
          ? 'w-16 h-16 text-3xl'
          : 'w-14 h-14 text-2xl';

    if (this.tipoNormalizado() === 'icone') {
      return `${tam} bg-accent-purple/15 text-accent-purple border border-accent-purple/35`;
    }
    return `${tam} text-white shadow-sm`;
  });

  readonly classesIcone = computed<string>(() =>
    this.size() === 'sm' ? 'h-5 w-5' : this.size() === 'lg' ? 'h-8 w-8' : 'h-7 w-7'
  );

  readonly ariaLabel = computed<string>(() => {
    const nome = (this.nome() ?? '').trim();
    return nome ? `Avatar de ${nome}` : 'Avatar do usuário';
  });
}
