import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ContentChild,
  Directive,
  EventEmitter,
  Input,
  Output,
  TemplateRef,
  booleanAttribute,
  forwardRef,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Aparência do controle que liga a seção. */
export type FieldsetToggleStyle = 'switch' | 'checkbox';
/** `card`: caixa com borda e fundo; `plain`: só a linha do título e o conteúdo recuado. */
export type FieldsetVariant = 'card' | 'plain';

/**
 * Conteúdo preguiçoso do `ds-fieldset`: `<ng-template dsFieldsetContent>…</ng-template>`.
 * Só é criado na primeira vez em que a seção abre (útil para listas pesadas e anexos).
 */
@Directive({ selector: 'ng-template[dsFieldsetContent]', standalone: true })
export class FieldsetContentDirective {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Ações do cabeçalho (botões à direita do título): `<ng-template dsFieldsetActions>`. */
@Directive({ selector: 'ng-template[dsFieldsetActions]', standalone: true })
export class FieldsetActionsDirective {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

let nextId = 0;

/**
 * Fieldset condicional: um título com um seletor (switch ou checkbox) que, marcado, revela os campos
 * da seção logo abaixo. Ex.: "Possui deficiência?" → campo de detalhes; "Usa medicações?" → lista.
 *
 * - É um `ControlValueAccessor` booleano: `formControlName="hasDisabilities"` liga direto no form.
 *   Sem form, use `[(checked)]`.
 * - `[toggleable]="false"` vira um fieldset comum, sempre aberto (mesmo visual, sem seletor).
 * - `[locked]` impede desmarcar (ex.: há itens na lista); `lockedHint` explica o porquê.
 * - Conteúdo: `<ng-content>` (sempre criado, só escondido) ou `<ng-template dsFieldsetContent>`
 *   (criado na primeira abertura e mantido depois).
 * - Acessível: `<fieldset>` + `<legend>`, seletor com `role="switch"`/checkbox, `aria-expanded` e
 *   `aria-controls` apontando para o corpo, que fica `inert` quando fechado.
 */
@Component({
  selector: 'ds-fieldset',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  templateUrl: './fieldset.component.html',
  styleUrl: './fieldset.component.css',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => FieldsetComponent), multi: true },
  ],
  host: {
    class: 'ds-fieldset-host',
    '[class.ds-fieldset-host--open]': 'isOpen',
  },
})
export class FieldsetComponent implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);

  /** Título da seção (vai no `<legend>`). */
  @Input() legend = '';
  /** Linha de apoio abaixo do título. */
  @Input() description = '';
  /** Texto mostrado no lugar da descrição quando a seção está desmarcada (ex.: "Nenhuma informada"). */
  @Input() offHint = '';
  /** Selo à direita do título (ex.: quantidade de itens). Vazio/`null` não mostra. */
  @Input() badge: string | number | null = null;
  @Input({ transform: booleanAttribute }) toggleable = true;
  @Input() toggleStyle: FieldsetToggleStyle = 'switch';
  @Input() variant: FieldsetVariant = 'card';
  @Input({ transform: booleanAttribute }) disabled = false;
  /** Marcado e travado: não deixa desmarcar. */
  @Input({ transform: booleanAttribute }) locked = false;
  @Input() lockedHint = '';
  /** Rótulo acessível do seletor (padrão: o próprio título). */
  @Input() toggleAriaLabel = '';
  @Input() inputId = `ds-fieldset-${++nextId}`;

  /** Marcado (aberto). Com form, prefira `formControlName`. */
  @Input({ transform: booleanAttribute })
  set checked(value: boolean) {
    this.value = value;
    if (value) this.rendered = true;
  }
  get checked(): boolean {
    return this.value;
  }
  @Output() readonly checkedChange = new EventEmitter<boolean>();

  @ContentChild(FieldsetContentDirective) lazyContent?: FieldsetContentDirective;
  @ContentChild(FieldsetActionsDirective) actions?: FieldsetActionsDirective;

  protected value = false;
  /** O template preguiçoso já foi criado (fica criado depois da primeira abertura). */
  protected rendered = false;
  private onChange: (value: boolean) => void = () => {};
  protected onTouched: () => void = () => {};

  get bodyId(): string {
    return `${this.inputId}-body`;
  }

  get hintId(): string {
    return `${this.inputId}-hint`;
  }

  /** Aberto: sem seletor está sempre aberto. */
  get isOpen(): boolean {
    return !this.toggleable || this.value;
  }

  get hint(): string {
    if (this.value && this.locked && this.lockedHint) return this.lockedHint;
    if (!this.isOpen && this.offHint) return this.offHint;
    return this.description;
  }

  get toggleDisabled(): boolean {
    return this.disabled || (this.locked && this.value);
  }

  get hasBadge(): boolean {
    return this.badge !== null && this.badge !== undefined && this.badge !== '';
  }

  toggle(next = !this.value): void {
    if (!this.toggleable || this.disabled) return;
    if (this.locked && this.value && !next) return;
    if (next === this.value) return;
    this.value = next;
    if (next) this.rendered = true;
    this.onChange(next);
    this.checkedChange.emit(next);
    this.cdr.markForCheck();
  }

  protected onInputChange(event: Event): void {
    this.toggle((event.target as HTMLInputElement).checked);
    // Travado: o input nativo já trocou; volta ao valor real.
    (event.target as HTMLInputElement).checked = this.value;
  }

  writeValue(value: boolean | null | undefined): void {
    this.value = !!value;
    if (this.value) this.rendered = true;
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    this.cdr.markForCheck();
  }
}
