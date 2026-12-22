import { Directive, ElementRef, HostListener, Input, Renderer2, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Diretiva mobile-friendly para campos numéricos decimais (kg, km, cm, RPE).
 * Substitui `<input type="number">` por `type="text" inputmode="decimal"`,
 * aceitando tanto vírgula (`,`) quanto ponto (`.`) nos teclados Android/iOS pt-BR
 * e mantendo o modelo Angular sempre como `number` (ou `null` quando vazio).
 */
@Directive({
  selector: 'input[appDecimalInput]',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DecimalInputDirective),
      multi: true,
    },
  ],
})
export class DecimalInputDirective implements ControlValueAccessor {
  @Input() maxDecimals: number = 2;
  @Input() emptyValue: number | null = null;

  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};
  private isFocused: boolean = false;

  constructor(
    private el: ElementRef<HTMLInputElement>,
    private renderer: Renderer2
  ) {
    const nativeEl = this.el.nativeElement;
    this.renderer.setAttribute(nativeEl, 'inputmode', 'decimal');
    this.renderer.setAttribute(nativeEl, 'autocomplete', 'off');
  }

  writeValue(value: number | string | null | undefined): void {
    // Evita sobrescrever o que o usuário está digitando (ex: "12," ou "12.0") enquanto focado
    if (this.isFocused) return;

    const texto =
      value === null || value === undefined || value === ''
        ? ''
        : String(value);

    this.renderer.setProperty(this.el.nativeElement, 'value', texto);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.renderer.setProperty(this.el.nativeElement, 'disabled', isDisabled);
  }

  @HostListener('focus')
  onFocus(): void {
    this.isFocused = true;
  }

  @HostListener('input')
  onInput(): void {
    const input = this.el.nativeElement;
    const sanitizado = this.sanitizarTexto(input.value);

    if (sanitizado !== input.value) {
      this.renderer.setProperty(input, 'value', sanitizado);
    }

    if (sanitizado === '' || sanitizado === '.' || sanitizado === ',') {
      this.onChange(this.emptyValue);
      return;
    }

    const normalizado = sanitizado.replace(',', '.');
    const numero = Number(normalizado);
    if (Number.isFinite(numero)) {
      this.onChange(numero);
    }
  }

  @HostListener('blur')
  onBlur(): void {
    this.isFocused = false;
    this.onTouched();

    const input = this.el.nativeElement;
    const sanitizado = this.sanitizarTexto(input.value);
    if (sanitizado === '' || sanitizado === '.' || sanitizado === ',') {
      this.renderer.setProperty(input, 'value', this.emptyValue !== null ? String(this.emptyValue) : '');
      this.onChange(this.emptyValue);
      return;
    }

    const numero = Number(sanitizado.replace(',', '.'));
    if (Number.isFinite(numero)) {
      this.renderer.setProperty(input, 'value', String(numero));
      this.onChange(numero);
    }
  }

  private sanitizarTexto(raw: string): string {
    // Mantém apenas dígitos, ponto e vírgula
    const apenasValidos = raw.replace(/[^0-9.,]/g, '');
    // Garante no máximo um separador decimal (o primeiro digitado)
    let separadorEncontrado = false;
    let resultado = '';
    let casasDecimais = 0;

    for (const ch of apenasValidos) {
      if (ch === '.' || ch === ',') {
        if (!separadorEncontrado && this.maxDecimals > 0) {
          separadorEncontrado = true;
          resultado += ch;
        }
      } else {
        if (separadorEncontrado) {
          if (casasDecimais < this.maxDecimals) {
            resultado += ch;
            casasDecimais++;
          }
        } else {
          resultado += ch;
        }
      }
    }

    return resultado;
  }
}
