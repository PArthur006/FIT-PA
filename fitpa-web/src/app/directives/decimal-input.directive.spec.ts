import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { DecimalInputDirective } from './decimal-input.directive';

@Component({
  standalone: true,
  imports: [FormsModule, DecimalInputDirective],
  template: `
    <input
      id="peso"
      type="text"
      inputmode="decimal"
      appDecimalInput
      [emptyValue]="0"
      [(ngModel)]="peso"
    />
    <input
      id="rpe"
      type="text"
      inputmode="decimal"
      appDecimalInput
      [maxDecimals]="1"
      [(ngModel)]="rpe"
    />
  `,
})
class TestHostComponent {
  peso: number = 0;
  rpe: number | null = null;
}

describe('DecimalInputDirective', () => {
  it('deve aceitar vírgula e ponto como separador decimal e atualizar o ngModel como number', async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const pesoInput: HTMLInputElement = fixture.nativeElement.querySelector('#peso');

    pesoInput.value = '22,5';
    pesoInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.peso).toBe(22.5);

    pesoInput.value = '27.75';
    pesoInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.peso).toBe(27.75);
  });

  it('deve remover caracteres inválidos, limitar casas decimais e usar emptyValue quando vazio', async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const pesoInput: HTMLInputElement = fixture.nativeElement.querySelector('#peso');
    const rpeInput: HTMLInputElement = fixture.nativeElement.querySelector('#rpe');

    rpeInput.value = '8,55abc';
    rpeInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(rpeInput.value).toBe('8,5');
    expect(fixture.componentInstance.rpe).toBe(8.5);

    pesoInput.value = '';
    pesoInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.peso).toBe(0);
  });
});
