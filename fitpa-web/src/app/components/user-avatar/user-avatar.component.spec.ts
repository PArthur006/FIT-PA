import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UserAvatarComponent } from './user-avatar.component';

describe('UserAvatarComponent', () => {
  it('renderiza inicial em maiúscula com cor da paleta curada e fallback seguro', () => {
    TestBed.configureTestingModule({
      imports: [UserAvatarComponent],
    });

    const fixture = TestBed.createComponent(UserAvatarComponent);
    fixture.componentRef.setInput('nome', 'arthur');
    fixture.componentRef.setInput('avatarTipo', 'inicial');
    fixture.componentRef.setInput('avatarValor', '#047857');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.inicial()).toBe('A');
    expect(comp.corFundo()).toBe('#047857');
    expect(fixture.nativeElement.textContent.trim()).toBe('A');

    // Cor inválida cai no fallback seguro (#9333EA)
    fixture.componentRef.setInput('avatarValor', '#000000');
    fixture.detectChanges();
    expect(comp.corFundo()).toBe('#9333EA');
  });

  it('renderiza ícone SVG quando avatarTipo é icone e aplica fallback para ícone inválido', () => {
    TestBed.configureTestingModule({
      imports: [UserAvatarComponent],
    });

    const fixture = TestBed.createComponent(UserAvatarComponent);
    fixture.componentRef.setInput('nome', 'Maria');
    fixture.componentRef.setInput('avatarTipo', 'icone');
    fixture.componentRef.setInput('avatarValor', 'foguete');
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    expect(comp.tipoNormalizado()).toBe('icone');
    expect(comp.iconeNormalizado()).toBe('foguete');
    expect(fixture.nativeElement.querySelector('svg')).not.toBeNull();

    fixture.componentRef.setInput('avatarValor', 'desconhecido');
    fixture.detectChanges();
    expect(comp.iconeNormalizado()).toBe('haltere');
  });
});
