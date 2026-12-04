import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  Injector,
  afterNextRender,
  forwardRef,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { DS_SKELETON_HOST } from '../skeleton/skeleton.directive';

/**
 * Área de texto com dois comportamentos opcionais, definidos por quem usa:
 *
 * - **Altura**: `rows` fixo (padrão, com rolagem) ou `[autoResize]="true"`: começa com `rows` linhas e cresce
 *   para baixo conforme o texto, sem barra de rolagem; `maxRows` limita o crescimento (depois disso rola).
 * - **Exibição**: normal (padrão) ou `[collapsible]="true"`: aparece recolhido como um botão com o rótulo; ao
 *   clicar, desliza abrindo o campo já com o cursor. Com texto, abre expandido; recolher mostra um resumo
 *   do texto no botão. `collapseWhenEmpty` (padrão `true`) recolhe de novo ao sair do campo vazio.
 *
 * ```html
 * <ds-textarea label="Complemento" [collapsible]="true" [autoResize]="true" [rows]="2" formControlName="obs" />
 * ```
 */
/** Duração do deslizar (igual ao CSS). */
const SLIDE_MS = 260;

@Component({
  selector: 'ds-textarea',
  hostDirectives: [DS_SKELETON_HOST],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div
      class="ds-textarea-wrapper"
      [class.ds-textarea--error]="error"
      [class.ds-textarea--disabled]="disabled"
      [class.ds-textarea--collapsible]="collapsible"
      [class.ds-textarea--expanded]="isExpanded"
      [class.ds-textarea--settled]="isExpanded && settled"
      [class.ds-textarea--auto]="autoResize"
    >
      <button
        *ngIf="collapsible"
        type="button"
        class="ds-textarea__toggle"
        data-sk="text"
        [disabled]="disabled"
        [attr.aria-expanded]="isExpanded"
        [attr.aria-controls]="inputId"
        (click)="toggle()"
      >
        <i
          class="fa-solid ds-textarea__toggle-icon"
          [class.fa-plus]="!isExpanded && !value"
          [class.fa-pen]="!isExpanded && !!value"
          [class.fa-chevron-up]="isExpanded"
          aria-hidden="true"
        ></i>
        <span class="ds-textarea__toggle-label">
          {{ toggleText }}
          <span *ngIf="required" class="ds-textarea__required">*</span>
        </span>
        <span *ngIf="!isExpanded && value" class="ds-textarea__toggle-preview">{{ value }}</span>
      </button>

      <label *ngIf="label && !collapsible" class="ds-textarea__label" [attr.for]="inputId" data-sk="text">
        {{ label }}
        <span *ngIf="required" class="ds-textarea__required">*</span>
      </label>

      <div class="ds-textarea__collapse" [attr.aria-hidden]="collapsible && !isExpanded ? 'true' : null">
        <div class="ds-textarea__collapse-inner">
          <div class="ds-textarea__container">
            <textarea
              #field
              [id]="inputId"
              [attr.aria-label]="collapsible ? toggleText : null"
              [placeholder]="placeholder"
              [disabled]="disabled"
              [value]="value"
              [rows]="rows"
              [attr.tabindex]="collapsible && !isExpanded ? -1 : null"
              class="ds-textarea__field"
              data-sk
              (input)="onInput($event)"
              (blur)="onBlur()"
            ></textarea>
          </div>
        </div>
      </div>
      <span *ngIf="error" class="ds-textarea__error" data-sk="text">{{ error }}</span>
      <span *ngIf="hint && !error" class="ds-textarea__hint" data-sk="text">{{ hint }}</span>
    </div>
  `,
  styleUrl: './textarea.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TextareaComponent),
      multi: true,
    },
  ],
})
export class TextareaComponent implements ControlValueAccessor, AfterViewInit, OnChanges, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly injector = inject(Injector);

  @Input() label = '';
  @Input() placeholder = '';
  /** Linhas visíveis; com `autoResize`, é a altura mínima. */
  @Input() rows = 4;
  @Input() error = '';
  @Input() hint = '';
  @Input() required = false;
  @Input() disabled = false;
  @Input() inputId = `ds-textarea-${Math.random().toString(36).slice(2, 9)}`;

  /** Cresce para baixo conforme o texto, em vez de rolar. */
  @Input() autoResize = false;
  /** Com `autoResize`: máximo de linhas antes de rolar (0 = sem limite). */
  @Input() maxRows = 0;

  /** Exibe recolhido, como um botão que desliza abrindo o campo. */
  @Input() collapsible = false;
  /** Texto do botão recolhido (padrão: `label`, senão `placeholder`). */
  @Input() collapsedLabel = '';
  /** Recolhe de novo ao sair do campo sem texto. */
  @Input() collapseWhenEmpty = true;
  /** Estado aberto/fechado controlado por fora (opcional). */
  @Input() set expanded(value: boolean | null | undefined) {
    if (value == null) return;
    this.isExpanded = !!value;
    this.settled = this.isExpanded;
    this.afterLayout();
  }
  @Output() expandedChange = new EventEmitter<boolean>();

  @ViewChild('field') private fieldRef?: ElementRef<HTMLTextAreaElement>;

  value = '';
  isExpanded = false;
  /** Aberto e sem animação em curso: o campo cresce livre, sem recorte. */
  settled = false;
  private settleTimer?: ReturnType<typeof setTimeout>;

  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  get toggleText(): string {
    return this.collapsedLabel || this.label || this.placeholder || 'Adicionar texto';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['autoResize'] || changes['rows'] || changes['maxRows']) {
      this.afterLayout();
    }
  }

  ngAfterViewInit(): void {
    this.resize();
  }

  ngOnDestroy(): void {
    clearTimeout(this.settleTimer);
  }

  writeValue(value: string): void {
    this.value = value != null ? String(value) : '';
    if (this.collapsible && this.value && !this.isExpanded) {
      this.isExpanded = true;
      this.settled = true; // veio aberto: sem animação
    }
    this.cdr.markForCheck();
    this.afterLayout();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    this.cdr.markForCheck();
  }

  onInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.value = target.value;
    this.onChange(this.value);
    this.resize();
  }

  onBlur(): void {
    this.onTouched();
    if (this.collapsible && this.collapseWhenEmpty && !this.value.trim() && this.isExpanded) {
      this.setExpanded(false, false);
    }
  }

  /** Abre ou fecha o campo recolhido. */
  toggle(): void {
    if (this.disabled) return;
    this.setExpanded(!this.isExpanded, true);
  }

  /** Abre o campo (e foca) — para quem quer abrir por código. */
  expand(focus = true): void {
    this.setExpanded(true, focus);
  }

  collapse(): void {
    this.setExpanded(false, false);
  }

  private setExpanded(open: boolean, focus: boolean): void {
    if (this.isExpanded === open) return;
    this.isExpanded = open;
    // anima só o abrir/fechar; aberto, o campo cresce com o texto sem transição nem recorte
    clearTimeout(this.settleTimer);
    this.settled = false;
    if (open) {
      this.settleTimer = setTimeout(() => {
        this.settled = true;
        this.cdr.markForCheck();
      }, SLIDE_MS);
    }
    this.expandedChange.emit(open);
    this.cdr.markForCheck();
    if (open) {
      this.afterLayout(() => {
        if (focus) {
          const el = this.fieldRef?.nativeElement;
          el?.focus({ preventScroll: true });
          el?.setSelectionRange(el.value.length, el.value.length);
        }
      });
    }
  }

  private afterLayout(then?: () => void): void {
    // depois da renderização aplicar [value]/[rows] e abrir o colapso (com ou sem zone.js)
    afterNextRender(
      () => {
        this.resize();
        then?.();
      },
      { injector: this.injector },
    );
  }

  /** Ajusta a altura ao conteúdo (só com `autoResize`). */
  resize(): void {
    const el = this.fieldRef?.nativeElement;
    if (!el) return;
    if (!this.autoResize) {
      el.style.height = '';
      el.style.overflowY = '';
      return;
    }
    el.style.height = 'auto'; // volta para `rows` linhas e mede o texto
    const style = getComputedStyle(el);
    const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    let height = el.scrollHeight + borders;
    let overflow = 'hidden';
    if (this.maxRows > 0) {
      const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const max = this.maxRows * line + padding + borders;
      if (height > max) {
        height = max;
        overflow = 'auto';
      }
    }
    el.style.height = `${Math.ceil(height)}px`;
    el.style.overflowY = overflow;
  }
}
