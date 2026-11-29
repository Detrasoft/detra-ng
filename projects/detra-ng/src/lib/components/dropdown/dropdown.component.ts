import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ContentChild,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  OnDestroy,
  Output,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  Overlay,
  OverlayModule,
  OverlayRef,
  FlexibleConnectedPositionStrategy,
} from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Subscription } from 'rxjs';
import { DS_SKELETON_HOST, DsSkeletonDirective } from '../skeleton/skeleton.directive';

/* ═══════════════════════════════════════════
   Dropdown Component
   ═══════════════════════════════════════════ */

@Component({
  selector: 'ds-dropdown',
  hostDirectives: [DS_SKELETON_HOST],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, OverlayModule],
  styleUrl: './dropdown.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DropdownComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="ds-dropdown-wrapper"
      [class.ds-dropdown--error]="error"
      [class.ds-dropdown--disabled]="disabled"
    >
      <!-- Label -->
      <label *ngIf="label" class="ds-dropdown__label" [attr.for]="inputId" data-sk="text">
        {{ label }}
        <span *ngIf="required" class="ds-dropdown__required">*</span>
      </label>

      <!-- Field Container -->
      <div class="ds-dropdown__container" #origin>
        <button
          type="button"
          class="ds-dropdown__field"
          data-sk
          [class.ds-dropdown__field--focused]="isPanelOpen"
          [class.ds-dropdown__field--disabled]="disabled"
          [disabled]="disabled"
          [attr.aria-expanded]="isPanelOpen"
          [attr.aria-controls]="isPanelOpen ? panelId : null"
          [attr.aria-activedescendant]="activeIndex >= 0 ? panelId + '-' + activeIndex : null"
          aria-haspopup="listbox"
          (click)="onToggle($event)"
          (keydown)="onKeydown($event)"
        >
          <span
            class="ds-dropdown__value"
            [class.ds-dropdown__placeholder]="!hasValue"
            style="display: inline-flex; align-items: center; gap: 8px;"
          >
            <ng-container *ngIf="selectedItemTemplate && hasValue; else defaultSelectedTpl">
              <ng-container
                *ngTemplateOutlet="selectedItemTemplate; context: { $implicit: getSelectedItem() }"
              ></ng-container>
            </ng-container>
            <ng-template #defaultSelectedTpl>
              <ng-container *ngIf="hasValue">
                <ng-container
                  *ngTemplateOutlet="visualTpl; context: { $implicit: getSelectedItem() }"
                ></ng-container>
              </ng-container>
              <span class="ds-dropdown__value-text">{{ getDisplayValue() }}</span>
              <span
                *ngIf="multiple && selectedCount > 1"
                class="ds-dropdown__more"
                [attr.aria-label]="'+' + (selectedCount - 1) + ' selecionados'"
              >+{{ selectedCount - 1 }}</span>
            </ng-template>
          </span>

          <span
            class="ds-dropdown__toggle-icon"
            [class.ds-dropdown__toggle-icon--open]="isPanelOpen"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </button>
      </div>

      <!-- Error / Hint -->
      <span *ngIf="error" class="ds-dropdown__error" data-sk="text">{{ error }}</span>
      <span *ngIf="hint && !error" class="ds-dropdown__hint" data-sk="text">{{ hint }}</span>
    </div>

    <!-- ═══════════════════════════════════════════
         Overlay Panel Template
         ═══════════════════════════════════════════ -->
    <!-- Ícone (FontAwesome) colorido por optionColor, ou bolinha de cor quando só há cor -->
    <ng-template #visualTpl let-item>
      <ng-container *ngIf="getItemIcon(item) as icon; else colorDotTpl">
        <i
          class="ds-dropdown__option-icon"
          [ngClass]="icon"
          [style.color]="getItemColor(item)"
          aria-hidden="true"
        ></i>
      </ng-container>
      <ng-template #colorDotTpl>
        <span
          *ngIf="getItemColor(item) as color"
          class="ds-dropdown__option-dot"
          [style.background-color]="color"
          aria-hidden="true"
        ></span>
      </ng-template>
    </ng-template>

    <ng-template #panelTemplate>
      <div
        class="ds-dropdown__panel"
        [id]="panelId"
        role="listbox"
        [class.ds-dropdown__panel--multiple]="multiple"
        [attr.aria-multiselectable]="multiple ? 'true' : null"
        [attr.aria-label]="label || 'Opções'"
      >
        <!-- Filter Header -->
        <div *ngIf="filter" class="ds-dropdown__filter-container">
          <div class="ds-dropdown__filter-box">
            <svg class="ds-dropdown__filter-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              #filterInput
              type="text"
              class="ds-dropdown__filter-input"
              [placeholder]="filterPlaceholder"
              [value]="filterValue"
              (input)="onFilterInput($event)"
              (keydown)="onFilterKeydown($event)"
            />
            <button
              *ngIf="filterValue"
              type="button"
              class="ds-dropdown__filter-clear"
              (click)="clearFilter($event)"
              title="Limpar busca"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <!-- Ações do modo múltiplo -->
        <div *ngIf="multiple && selectedCount > 0" class="ds-dropdown__multi-bar">
          <span class="ds-dropdown__multi-count">{{ selectedCount }} {{ selectedCount === 1 ? selectedSingularLabel : selectedPluralLabel }}</span>
          <button
            type="button"
            class="ds-dropdown__multi-clear"
            data-testid="ds-dropdown-clear"
            (click)="clearSelection($event)"
          >
            {{ clearLabel }}
          </button>
        </div>

        <!-- Items -->
        <button
          *ngFor="let item of filteredOptions; let i = index; trackBy: trackByFn"
          type="button"
          class="ds-dropdown__item"
          [class.ds-dropdown__item--active]="i === activeIndex"
          [class.ds-dropdown__item--selected]="isSelected(item)"
          [id]="panelId + '-' + i"
          role="option"
          [attr.aria-selected]="isSelected(item)"
          (click)="selectItem(item, $event)"
          (mouseenter)="activeIndex = i"
        >
          <span
            *ngIf="multiple"
            class="ds-dropdown__check"
            [class.ds-dropdown__check--on]="isSelected(item)"
            aria-hidden="true"
          >
            <svg *ngIf="isSelected(item)" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </span>
          <!-- Custom template or default label -->
          <ng-container *ngIf="itemTemplate; else defaultItemTpl">
            <ng-container
              *ngTemplateOutlet="itemTemplate; context: { $implicit: item }"
            ></ng-container>
          </ng-container>

          <ng-template #defaultItemTpl>
            <span class="ds-dropdown__item-content">
              <ng-container *ngTemplateOutlet="visualTpl; context: { $implicit: item }"></ng-container>
              <span class="ds-dropdown__item-text">{{ getItemLabel(item) }}</span>
            </span>
          </ng-template>
        </button>

        <!-- Empty state -->
        <div *ngIf="filteredOptions.length === 0" class="ds-dropdown__empty">
          {{ filterValue ? emptyFilterMessage : emptyMessage }}
        </div>
      </div>
    </ng-template>
  `,
})
export class DropdownComponent implements ControlValueAccessor, OnDestroy {
  private readonly overlay = inject(Overlay);
  private readonly vcr = inject(ViewContainerRef);
  private readonly cdr = inject(ChangeDetectorRef);

  /* ── Inputs ── */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Input() options: any[] = [];
  @Input() optionLabel = '';
  @Input() optionValue = '';
  /** Campo da opção com a classe do ícone FontAwesome (ex.: `fa-solid fa-wallet`). Cai em `icone`/`icon`. */
  @Input() optionIcon = 'icon';
  /** Campo da opção com a cor (hex/CSS) do ícone; sem ícone, vira uma bolinha de cor. */
  @Input() optionColor = 'color';
  @Input() emptyMessage = 'Nenhuma opção disponível.';
  @Input() placeholder = 'Selecione...';
  @Input() label = '';
  @Input() error = '';
  @Input() hint = '';
  @Input() required = false;
  @Input() disabled = false;
  @Input() inputId = `ds-dd-${Math.random().toString(36).slice(2, 9)}`;
  @Input() filter = true;
  @Input() filterBy = '';
  @Input() filterPlaceholder = 'Buscar...';
  @Input() emptyFilterMessage = 'Nenhum resultado encontrado.';
  /**
   * Seleção múltipla: o valor vira um array (`[]` quando vazio), cada clique alterna o item
   * e o painel continua aberto. O botão mostra o 1º rótulo + `+N`.
   */
  @Input() multiple = false;
  @Input() clearLabel = 'Limpar';
  @Input() selectedSingularLabel = 'selecionado';
  @Input() selectedPluralLabel = 'selecionados';

  /* ── Outputs ── */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() onChange = new EventEmitter<any>();

  /* ── Content projection ── */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @ContentChild('itemTemplate') itemTemplate?: TemplateRef<{ $implicit: any }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @ContentChild('selectedItemTemplate') selectedItemTemplate?: TemplateRef<{ $implicit: any }>;

  /* ── ViewChildren ── */
  @ViewChild('panelTemplate') panelTemplate!: TemplateRef<unknown>;
  @ViewChild('origin') originRef!: ElementRef<HTMLElement>;
  @ViewChild('filterInput') filterInput?: ElementRef<HTMLInputElement>;

  /* ── State ── */
  isPanelOpen = false;
  activeIndex = -1;
  panelId = `ds-dd-panel-${Math.random().toString(36).slice(2, 9)}`;
  filterValue = '';

  /* ── Internals ── */
  private overlayRef: OverlayRef | null = null;
  private backdropSub?: Subscription;
  private justClosedByBackdrop = false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private value: any = null;

  /* ── CVA ── */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private onChangeFn: (v: any) => void = () => {};
  private onTouchedFn: () => void = () => {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  writeValue(value: any): void {
    if (this.multiple) {
      this.value = Array.isArray(value) ? [...value] : value == null ? [] : [value];
    } else {
      this.value = value ?? null;
    }
    this.cdr.markForCheck();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerOnChange(fn: (v: any) => void): void {
    this.onChangeFn = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    this.cdr.markForCheck();
  }

  /* ── Lifecycle ── */

  ngOnDestroy(): void {
    this.destroyOverlay();
  }

  /* ══════════════════════════════════════════
     Public API / Template methods
     ══════════════════════════════════════════ */

  get hasValue(): boolean {
    if (this.multiple) return this.selectedValues.length > 0;
    return this.value != null;
  }

  /** Valores selecionados no modo múltiplo (sempre array). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get selectedValues(): any[] {
    if (Array.isArray(this.value)) return this.value;
    return this.value == null ? [] : [this.value];
  }

  get selectedCount(): number {
    return this.multiple ? this.selectedValues.length : this.hasValue ? 1 : 0;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getSelectedItem(): any {
    if (this.multiple) {
      const first = this.selectedValues[0];
      return first == null ? null : this.findMatchingItem(first) || first;
    }
    return this.findMatchingItem(this.value) || this.value;
  }

  /** Itens (opções) selecionados, na ordem da seleção. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getSelectedItems(): any[] {
    return this.selectedValues.map((v) => this.findMatchingItem(v) || v);
  }

  getDisplayValue(): string {
    if (!this.hasValue) {
      return this.placeholder;
    }

    const selectedItem = this.getSelectedItem();
    return this.getItemLabel(selectedItem);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getItemLabel(item: any): string {
    if (item == null) return '';
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    if (this.optionLabel) {
      const val = this.resolveField(item, this.optionLabel);
      if (val != null && String(val).trim() !== '') {
        return String(val);
      }
    }
    if (item.valor != null && String(item.valor).trim() !== '') return String(item.valor);
    if (item.value != null && String(item.value).trim() !== '') return String(item.value);
    if (item.label != null && String(item.label).trim() !== '') return String(item.label);
    if (item.name != null && String(item.name).trim() !== '') return String(item.name);
    return String(item);
  }

  getSelectedIcon(): string | null {
    if (!this.hasValue) return null;
    return this.getItemIcon(this.getSelectedItem());
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getItemIcon(item: any): string | null {
    if (item == null || typeof item !== 'object') return null;
    const raw = (this.optionIcon && this.resolveField(item, this.optionIcon)) || item.icone || item.icon;
    return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getItemColor(item: any): string | null {
    if (item == null || typeof item !== 'object' || !this.optionColor) return null;
    const raw = this.resolveField(item, this.optionColor);
    return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private resolveField(obj: any, path: string): any {
    return path.split('.').reduce((acc, key) => acc?.[key], obj);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  trackByFn(index: number, item: any): any {
    if (item == null) return index;
    if (this.optionValue) {
      const val = this.resolveField(item, this.optionValue);
      return val !== undefined ? val : index;
    }
    return item.id ?? item.value ?? item.val ?? index;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private findMatchingItem(val: any): any {
    if (!this.options) return null;
    return this.options.find((opt) => {
      if (this.optionValue) {
        return this.resolveField(opt, this.optionValue) === val;
      }
      if (opt && typeof opt === 'object' && opt.id !== undefined && val && typeof val === 'object' && val.id !== undefined) {
        return opt.id === val.id;
      }
      return opt === val;
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get filteredOptions(): any[] {
    if (!this.filter || !this.filterValue || this.filterValue.trim() === '') {
      return this.options || [];
    }

    const query = this.filterValue.trim().toLowerCase();

    return (this.options || []).filter((item) => {
      if (item == null) return false;

      // Direct label
      const label = this.getItemLabel(item).toLowerCase();
      if (label.includes(query)) return true;

      // FilterBy specific field
      if (this.filterBy) {
        const val = this.resolveField(item, this.filterBy);
        if (val != null && String(val).toLowerCase().includes(query)) return true;
      }

      // Object properties fallback
      if (typeof item === 'object') {
        for (const key of Object.keys(item)) {
          const val = item[key];
          if (val != null && typeof val !== 'object' && typeof val !== 'function') {
            if (String(val).toLowerCase().includes(query)) {
              return true;
            }
          }
        }
      }

      return false;
    });
  }

  onFilterInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.filterValue = input.value;
    this.activeIndex = 0;
    this.cdr.markForCheck();
  }

  onFilterKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (this.filteredOptions.length > 0) {
        this.activeIndex = 0;
        this.scrollToActive();
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.filteredOptions.length > 0 && this.activeIndex >= 0 && this.activeIndex < this.filteredOptions.length) {
        this.selectItem(this.filteredOptions[this.activeIndex]);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.closePanel();
    }
  }

  clearFilter(event: Event): void {
    event.stopPropagation();
    this.filterValue = '';
    this.activeIndex = 0;
    this.cdr.markForCheck();
    setTimeout(() => this.filterInput?.nativeElement?.focus(), 10);
  }

  /* ── Input events ── */

  onKeydown(event: KeyboardEvent): void {
    if (!this.isPanelOpen) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault();
        this.openPanel();

        this.activeIndex = Math.max(0, this.firstSelectedIndex());
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.activeIndex = (this.activeIndex + 1) % (this.filteredOptions?.length || 1);
        this.scrollToActive();
        break;

      case 'ArrowUp':
        event.preventDefault();
        this.activeIndex = this.activeIndex <= 0 ? (this.filteredOptions?.length || 1) - 1 : this.activeIndex - 1;
        this.scrollToActive();
        break;

      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.filteredOptions && this.activeIndex >= 0 && this.activeIndex < this.filteredOptions.length) {
          this.selectItem(this.filteredOptions[this.activeIndex]);
        }
        break;

      case 'Escape':
        event.preventDefault();
        this.closePanel();
        break;
    }
  }

  onToggle(event: Event): void {
    event.stopPropagation();
    if (this.disabled) return;

    if (this.justClosedByBackdrop) {
      this.justClosedByBackdrop = false;
      return;
    }

    if (this.isPanelOpen) {
      this.closePanel();
    } else {
      this.openPanel();
      if (this.hasValue) {
        this.activeIndex = Math.max(0, this.firstSelectedIndex());
        setTimeout(() => this.scrollToActive(), 50);
      } else {
        this.activeIndex = -1;
      }
    }
  }

  /* ── Selection ── */

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  selectItem(item: any, event?: Event): void {
    event?.stopPropagation();
    const val = this.optionValue ? this.resolveField(item, this.optionValue) : item;
    if (this.multiple) {
      this.toggleValue(val);
      return;
    }
    this.value = val;
    this.onChangeFn(val);
    this.onChange.emit(val);
    this.onTouchedFn();
    this.closePanel();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  isSelected(item: any): boolean {
    if (this.multiple) {
      const val = this.optionValue ? this.resolveField(item, this.optionValue) : item;
      return this.selectedValues.some((v) => this.sameValue(v, val));
    }
    const match = this.findMatchingItem(this.value);
    return item === match;
  }

  /** Limpa a seleção (modo múltiplo: `[]`; simples: `null`). */
  clearSelection(event?: Event): void {
    event?.stopPropagation();
    const next = this.multiple ? [] : null;
    this.value = next;
    this.onChangeFn(next);
    this.onChange.emit(next);
    this.onTouchedFn();
    this.cdr.markForCheck();
    this.overlayRef?.updatePosition();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toggleValue(val: any): void {
    const current = this.selectedValues;
    const exists = current.some((v) => this.sameValue(v, val));
    const next = exists ? current.filter((v) => !this.sameValue(v, val)) : [...current, val];
    this.value = next;
    this.onChangeFn(next);
    this.onChange.emit(next);
    this.onTouchedFn();
    this.cdr.markForCheck();
    // Painel continua aberto; a barra "Limpar" pode mudar a altura.
    setTimeout(() => this.overlayRef?.updatePosition());
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sameValue(a: any, b: any): boolean {
    if (a === b) return true;
    if (a && b && typeof a === 'object' && typeof b === 'object' && a.id !== undefined) {
      return a.id === b.id;
    }
    return false;
  }

  private firstSelectedIndex(): number {
    if (!this.hasValue) return -1;
    const opts = this.filteredOptions;
    if (this.multiple) {
      const idx = opts.findIndex((o) => this.isSelected(o));
      return idx;
    }
    const match = this.findMatchingItem(this.value);
    return match ? opts.indexOf(match) : -1;
  }

  /* ══════════════════════════════════════════
     CDK Overlay
     ══════════════════════════════════════════ */

  private openPanel(): void {
    if (this.isPanelOpen || this.disabled) return;

    const positionStrategy: FlexibleConnectedPositionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.originRef)
      .withPositions([
        {
          originX: 'start',
          originY: 'bottom',
          overlayX: 'start',
          overlayY: 'top',
          offsetY: 4,
        },
        {
          originX: 'start',
          originY: 'top',
          overlayX: 'start',
          overlayY: 'bottom',
          offsetY: -4,
        },
      ])
      .withPush(false);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      width: this.originRef.nativeElement.offsetWidth,
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-transparent-backdrop',
      disposeOnNavigation: false,
    });

    const portal = new TemplatePortal(this.panelTemplate, this.vcr);
    this.overlayRef.attach(portal);

    this.filterValue = '';
    this.isPanelOpen = true;
    this.cdr.markForCheck();

    if (this.filter) {
      setTimeout(() => {
        this.filterInput?.nativeElement?.focus();
      }, 50);
    }

    this.backdropSub?.unsubscribe();
    this.backdropSub = this.overlayRef.backdropClick().subscribe(() => {
      this.justClosedByBackdrop = true;
      this.closePanel();
      this.onTouchedFn();
      setTimeout(() => {
        this.justClosedByBackdrop = false;
      }, 200);
    });
  }

  private closePanel(): void {
    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
    }
    this.backdropSub?.unsubscribe();
    this.filterValue = '';
    this.isPanelOpen = false;
    this.cdr.markForCheck();
  }

  private destroyOverlay(): void {
    this.closePanel();
  }

  /* ── Helpers ── */

  private scrollToActive(): void {
    const panel = this.overlayRef?.overlayElement?.querySelector('.ds-dropdown__panel');
    const active = panel?.querySelector(`#${this.panelId}-${this.activeIndex}`) as HTMLElement;
    if (active && panel) {
      const panelRect = panel.getBoundingClientRect();
      const itemRect = active.getBoundingClientRect();
      if (itemRect.bottom > panelRect.bottom) {
        active.scrollIntoView({ block: 'nearest' });
      } else if (itemRect.top < panelRect.top) {
        active.scrollIntoView({ block: 'nearest' });
      }
    }
  }
}
