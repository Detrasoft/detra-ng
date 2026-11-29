import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostBinding,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  FlexibleConnectedPositionStrategy,
  Overlay,
  OverlayModule,
  OverlayRef,
} from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Subscription } from 'rxjs';
import { DS_SKELETON_HOST, DsSkeletonDirective } from '../skeleton/skeleton.directive';

/* ═══════════════════════════════════════════
   Locale & Types
   ═══════════════════════════════════════════ */

export interface DatepickerLocale {
  dayNames: string[];
  dayNamesShort: string[];
  monthNames: string[];
  monthNamesShort: string[];
  firstDayOfWeek: number;
}

/** Valor do datepicker em `selectionMode="range"` (datas no formato de `outputFormat`). */
export interface DateRangeValue {
  start: string | null;
  end: string | null;
}

export type DatepickerSelectionMode = 'single' | 'range';

export interface CalendarDay {
  date: Date;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  isDisabled: boolean;
  /** Entre o início e o fim (exclusivo) do intervalo — confirmado ou provisório (hover). */
  isInRange: boolean;
  isRangeStart: boolean;
  isRangeEnd: boolean;
}

export interface CalendarMonthGrid {
  year: number;
  month: number;
  title: string;
  days: CalendarDay[];
}

/** Abaixo desta largura o calendário mostra sempre 1 mês. */
const DS_DP_MOBILE_QUERY = '(max-width: 640px)';
/** Janela em que um clique logo após fechar pelo backdrop é ignorado (não reabre). */
const DS_DP_BACKDROP_GUARD_MS = 180;

export const DATEPICKER_LOCALE_PT_BR: DatepickerLocale = {
  dayNames: [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  monthNames: [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ],
  monthNamesShort: [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ],
  firstDayOfWeek: 0,
};

export const DATEPICKER_LOCALE_EN: DatepickerLocale = {
  dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  dayNamesShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  monthNames: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  monthNamesShort: [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ],
  firstDayOfWeek: 0,
};

/* ═══════════════════════════════════════════
   Component
   ═══════════════════════════════════════════ */

@Component({
  selector: 'ds-datepicker',
  hostDirectives: [DS_SKELETON_HOST],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, OverlayModule],
  styleUrl: './datepicker.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatepickerComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="ds-datepicker-wrapper"
      [class.ds-datepicker--error]="error"
      [class.ds-datepicker--disabled]="disabled"
      [class.ds-datepicker--open]="isOpen"
      [class.ds-datepicker--range]="isRange"
    >
      <!-- Label -->
      <label *ngIf="label" class="ds-datepicker__label" [attr.for]="inputId" data-sk="text">
        {{ label }}
        <span *ngIf="required" class="ds-datepicker__required">*</span>
      </label>

      <!-- Field (âncora do overlay) -->
      <div class="ds-datepicker__container" #origin>
        <input
          [id]="inputId"
          type="text"
          class="ds-datepicker__field"
          data-sk
          autocomplete="off"
          [value]="displayValue"
          [placeholder]="placeholder"
          [disabled]="disabled"
          [attr.aria-expanded]="isOpen"
          [attr.aria-controls]="isOpen ? panelId : null"
          aria-haspopup="dialog"
          (click)="toggleCalendar()"
          (blur)="onInputBlur($event)"
          (keyup.enter)="onInputBlur($event)"
        />
        <button
          type="button"
          class="ds-datepicker__toggle"
          data-sk-hide
          [disabled]="disabled"
          (click)="toggleCalendar()"
          tabindex="-1"
          aria-label="Abrir calendário"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </button>
      </div>

      <!-- Error / Hint -->
      <span *ngIf="error" class="ds-datepicker__error" data-sk="text">{{ error }}</span>
      <span *ngIf="hint && !error" class="ds-datepicker__hint" data-sk="text">{{ hint }}</span>
    </div>

    <!-- ═══════════════════════════════════════════
         Calendário (CDK Overlay, anexado ao body)
         ═══════════════════════════════════════════ -->
    <ng-template #panelTemplate>
      <div
        class="ds-datepicker__dropdown"
        role="dialog"
        [id]="panelId"
        [attr.aria-label]="label || 'Calendário'"
        [class.ds-datepicker__dropdown--multi]="visibleMonths > 1"
        [class.ds-datepicker__dropdown--range]="isRange"
        [style.--ds-dp-months]="viewMode === 'days' ? visibleMonths : 1"
        (mouseleave)="onDayHover(null)"
      >
        <div class="ds-datepicker__nav">
          <button
            type="button"
            class="ds-datepicker__nav-btn"
            (click)="prev($event)"
            aria-label="Anterior"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button
            type="button"
            class="ds-datepicker__nav-title ds-datepicker__nav-title--btn"
            (click)="toggleViewMode($event)"
          >
            <ng-container *ngIf="viewMode === 'days'">{{ navTitle }}</ng-container>
            <ng-container *ngIf="viewMode === 'years'">
              {{ yearsMatrix[0] }} - {{ yearsMatrix[yearsMatrix.length - 1] }}
            </ng-container>
          </button>

          <button
            type="button"
            class="ds-datepicker__nav-btn"
            (click)="next($event)"
            aria-label="Próximo"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        <div class="ds-datepicker__months" *ngIf="viewMode === 'days'">
          <div class="ds-datepicker__month" *ngFor="let grid of monthsView; trackBy: trackMonth">
            <div class="ds-datepicker__month-title" *ngIf="visibleMonths > 1">
              {{ grid.title }}
            </div>
            <div class="ds-datepicker__weekdays">
              <span *ngFor="let d of weekdayHeaders" class="ds-datepicker__weekday">{{ d }}</span>
            </div>

            <div class="ds-datepicker__days">
              <button
                *ngFor="let cell of grid.days; trackBy: trackDay"
                type="button"
                class="ds-datepicker__day"
                [class.ds-datepicker__day--other]="!cell.isCurrentMonth"
                [class.ds-datepicker__day--today]="cell.isToday"
                [class.ds-datepicker__day--selected]="cell.isSelected"
                [class.ds-datepicker__day--disabled]="cell.isDisabled"
                [class.ds-datepicker__day--in-range]="cell.isInRange"
                [class.ds-datepicker__day--range-start]="cell.isRangeStart"
                [class.ds-datepicker__day--range-end]="cell.isRangeEnd"
                [disabled]="!cell.isCurrentMonth || cell.isDisabled"
                [attr.aria-pressed]="cell.isSelected"
                (click)="selectDate(cell, $event)"
                (mouseenter)="onDayHover(cell.date)"
              >
                {{ cell.day }}
              </button>
            </div>
          </div>
        </div>

        <div class="ds-datepicker__years" *ngIf="viewMode === 'years'">
          <button
            *ngFor="let year of yearsMatrix"
            type="button"
            class="ds-datepicker__year"
            [class.ds-datepicker__year--selected]="year === viewYear"
            (click)="selectYear(year, $event)"
          >
            {{ year }}
          </button>
        </div>
      </div>
    </ng-template>
  `,
})
export class DatepickerComponent implements ControlValueAccessor, OnInit, OnDestroy {
  private readonly overlay = inject(Overlay);
  private readonly vcr = inject(ViewContainerRef);
  private readonly cdr = inject(ChangeDetectorRef);

  /* ── Inputs ── */
  @Input() label = '';
  @Input() placeholder = '';
  @Input() dateFormat = 'dd/mm/yy';
  @Input() locale: DatepickerLocale = DATEPICKER_LOCALE_PT_BR;
  @Input() required = false;
  @Input() disabled = false;
  @Input() error = '';
  @Input() hint = '';
  @Input() minDate = '';
  @Input() maxDate = '';
  @Input() inputId = `ds-dp-${Math.random().toString(36).slice(2, 9)}`;
  /** 'date' emite 'YYYY-MM-DD'; 'datetime' emite 'YYYY-MM-DDT00:00:00' (para backends com LocalDateTime) */
  @Input() outputFormat: 'date' | 'datetime' = 'date';
  /**
   * 'single' (padrão): valor é uma data (string).
   * 'range': valor é `DateRangeValue` ({ start, end }) — 1º clique marca o início, 2º o fim.
   */
  @Input() selectionMode: DatepickerSelectionMode = 'single';
  /** Meses lado a lado (1 a 3). Em telas ≤ 640px sempre 1. */
  @Input() numberOfMonths: 1 | 2 | 3 = 1;
  /** Separador entre as datas do intervalo no campo. */
  @Input() rangeSeparator = ' — ';

  /* ── Outputs ── */
  /** Emite o intervalo confirmado (2º clique, digitação ou limpeza) no modo 'range'. */
  @Output() rangeChange = new EventEmitter<DateRangeValue>();

  /* ── ViewChildren ── */
  @ViewChild('panelTemplate') panelTemplate!: TemplateRef<unknown>;
  @ViewChild('origin') originRef!: ElementRef<HTMLElement>;

  /* ── State ── */
  selectedDate: Date | null = null;
  /** Início/fim do intervalo em edição (podem estar à frente do valor confirmado). */
  rangeStart: Date | null = null;
  rangeEnd: Date | null = null;
  hoveredDate: Date | null = null;
  /** Primeiro mês visível. */
  viewMonth = new Date().getMonth();
  viewYear = new Date().getFullYear();
  isOpen = false;
  panelId = `ds-dp-panel-${Math.random().toString(36).slice(2, 9)}`;
  /** Meses efetivamente renderizados (numberOfMonths limitado e colapsado no mobile). */
  visibleMonths = 1;

  @HostBinding('class.ds-datepicker--open') get isOpenClass(): boolean {
    return this.isOpen;
  }

  monthsView: CalendarMonthGrid[] = [];
  /** Dias do primeiro mês visível (compatibilidade com a API anterior). */
  calendarDays: CalendarDay[] = [];
  displayValue = '';

  viewMode: 'days' | 'years' = 'days';
  yearsMatrix: number[] = [];

  private today = new Date();
  private committedStart: Date | null = null;
  private committedEnd: Date | null = null;

  /* ── Overlay internals ── */
  private overlayRef: OverlayRef | null = null;
  private overlaySubs = new Subscription();
  private justClosedByBackdrop = false;
  private backdropGuardTimer: ReturnType<typeof setTimeout> | null = null;

  /* ── CVA ── */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange: (v: any) => void = () => {};
  onTouched: () => void = () => {};

  get isRange(): boolean {
    return this.selectionMode === 'range';
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  writeValue(value: any): void {
    if (this.isRange) {
      this.writeRangeValue(value);
    } else {
      this.writeSingleValue(value);
    }
    this.generateCalendar();
    this.cdr.markForCheck();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerOnChange(fn: (v: any) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (isDisabled) this.closeCalendar();
    this.cdr.markForCheck();
  }

  /* ── Lifecycle ── */
  ngOnInit(): void {
    this.visibleMonths = this.resolveVisibleMonths();
    this.generateCalendar();
  }

  ngOnDestroy(): void {
    this.closeCalendar();
    if (this.backdropGuardTimer) clearTimeout(this.backdropGuardTimer);
  }

  /* ── Computed ── */
  get currentMonthName(): string {
    return this.locale.monthNames[this.viewMonth];
  }

  get navTitle(): string {
    if (this.visibleMonths <= 1 || this.monthsView.length <= 1) {
      return `${this.currentMonthName}  ${this.viewYear}`;
    }
    const first = this.monthsView[0];
    const last = this.monthsView[this.monthsView.length - 1];
    const short = this.locale.monthNamesShort;
    return first.year === last.year
      ? `${short[first.month]} – ${short[last.month]} ${last.year}`
      : `${short[first.month]} ${first.year} – ${short[last.month]} ${last.year}`;
  }

  get weekdayHeaders(): string[] {
    return Array.from(
      { length: 7 },
      (_, i) => this.locale.dayNamesShort[(this.locale.firstDayOfWeek + i) % 7],
    );
  }

  trackMonth(_: number, grid: CalendarMonthGrid): string {
    return `${grid.year}-${grid.month}`;
  }

  trackDay(_: number, cell: CalendarDay): number {
    return cell.date.getTime();
  }

  /* ── Actions ── */
  toggleCalendar(): void {
    if (this.disabled) return;
    if (this.justClosedByBackdrop) {
      this.justClosedByBackdrop = false;
      return;
    }
    if (this.isOpen) this.closeCalendar();
    else this.openCalendar();
  }

  toggleViewMode(e: Event): void {
    e.stopPropagation();
    this.viewMode = this.viewMode === 'days' ? 'years' : 'days';
    if (this.viewMode === 'years') this.generateYears();
    this.refreshOverlay();
  }

  prev(e: Event): void {
    if (this.viewMode === 'days') this.prevMonth(e);
    else this.prevDecade(e);
  }

  next(e: Event): void {
    if (this.viewMode === 'days') this.nextMonth(e);
    else this.nextDecade(e);
  }

  prevMonth(e: Event): void {
    e.stopPropagation();
    if (--this.viewMonth < 0) {
      this.viewMonth = 11;
      this.viewYear--;
    }
    this.generateCalendar();
  }

  nextMonth(e: Event): void {
    e.stopPropagation();
    if (++this.viewMonth > 11) {
      this.viewMonth = 0;
      this.viewYear++;
    }
    this.generateCalendar();
  }

  prevDecade(e: Event): void {
    e.stopPropagation();
    this.viewYear -= 20;
    this.generateYears();
  }

  nextDecade(e: Event): void {
    e.stopPropagation();
    this.viewYear += 20;
    this.generateYears();
  }

  selectYear(year: number, e: Event): void {
    e.stopPropagation();
    this.viewYear = year;
    this.viewMode = 'days';
    this.generateCalendar();
    this.refreshOverlay();
  }

  selectDate(cell: CalendarDay, e?: Event): void {
    e?.stopPropagation();
    if (!cell.isCurrentMonth || cell.isDisabled) return;

    if (!this.isRange) {
      this.selectedDate = cell.date;
      this.displayValue = this.formatDate(cell.date);
      this.onChange(this.toISO(cell.date));
      this.closeCalendar();
      this.generateCalendar();
      return;
    }

    if (!this.rangeStart || this.rangeEnd) {
      // 1º clique: novo início, calendário continua aberto.
      this.rangeStart = cell.date;
      this.rangeEnd = null;
      this.hoveredDate = null;
      this.displayValue = this.formatRange(this.rangeStart, null);
      this.generateCalendar();
      this.cdr.markForCheck();
      return;
    }

    // 2º clique: fecha o intervalo em ordem cronológica.
    const [start, end] = this.ordered(this.rangeStart, cell.date);
    this.commitRange(start, end);
    this.closeCalendar();
  }

  onDayHover(date: Date | null): void {
    if (!this.isRange || !this.rangeStart || this.rangeEnd) return;
    if (date === this.hoveredDate || (date && this.hoveredDate && this.isSameDay(date, this.hoveredDate))) {
      return;
    }
    this.hoveredDate = date;
    this.generateCalendar();
    this.cdr.markForCheck();
  }

  onInputBlur(event: Event): void {
    this.onTouched();
    const input = event.target as HTMLInputElement;
    const value = input.value.trim();

    if (this.isRange) {
      this.onRangeInputBlur(input, value);
      return;
    }

    if (!value) {
      this.selectedDate = null;
      this.displayValue = '';
      this.onChange('');
      return;
    }

    const parsed = this.parseDateString(value);
    if (parsed) {
      if (!this.isDisabled(parsed)) {
        this.selectedDate = parsed;
        this.viewYear = parsed.getFullYear();
        this.viewMonth = parsed.getMonth();
        this.displayValue = this.formatDate(parsed);
        this.onChange(this.toISO(parsed));
      } else {
        this.displayValue = this.selectedDate ? this.formatDate(this.selectedDate) : '';
      }
    } else {
      this.displayValue = this.selectedDate ? this.formatDate(this.selectedDate) : '';
    }
    input.value = this.displayValue;
    this.generateCalendar();
  }

  /* ═══════════════════════════════════════════
     CDK Overlay (append-to-body)
     ═══════════════════════════════════════════ */
  openCalendar(): void {
    if (this.isOpen || this.disabled) return;

    this.visibleMonths = this.resolveVisibleMonths();
    this.viewMode = 'days';
    const anchor = this.isRange ? this.rangeStart ?? this.committedStart : this.selectedDate;
    if (anchor) {
      this.viewYear = anchor.getFullYear();
      this.viewMonth = anchor.getMonth();
    }
    this.hoveredDate = null;
    this.generateCalendar();

    this.isOpen = true;
    this.cdr.markForCheck();

    if (!this.panelTemplate || !this.originRef) return;

    const positionStrategy: FlexibleConnectedPositionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.originRef)
      .withPositions([
        { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 6 },
        { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -6 },
        { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 6 },
        { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -6 },
      ])
      .withFlexibleDimensions(false)
      .withPush(true)
      .withViewportMargin(8);

    const ref = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-transparent-backdrop',
      panelClass: 'ds-datepicker-overlay-pane',
      disposeOnNavigation: false,
    });
    this.overlayRef = ref;
    ref.attach(new TemplatePortal(this.panelTemplate, this.vcr));

    this.overlaySubs.unsubscribe();
    this.overlaySubs = new Subscription();
    this.overlaySubs.add(
      ref.backdropClick().subscribe(() => {
        this.justClosedByBackdrop = true;
        this.closeCalendar();
        this.onTouched();
        if (this.backdropGuardTimer) clearTimeout(this.backdropGuardTimer);
        this.backdropGuardTimer = setTimeout(() => {
          this.justClosedByBackdrop = false;
          this.backdropGuardTimer = null;
        }, DS_DP_BACKDROP_GUARD_MS);
      }),
    );
    this.overlaySubs.add(
      ref.keydownEvents().subscribe((ev: KeyboardEvent) => {
        if (ev.key === 'Escape' || ev.key === 'Esc') {
          ev.preventDefault();
          ev.stopPropagation();
          this.closeCalendar();
        }
      }),
    );
    this.overlaySubs.add(
      ref.detachments().subscribe(() => {
        if (this.overlayRef !== ref) return;
        this.overlayRef = null;
        this.resetAfterClose();
      }),
    );
  }

  closeCalendar(): void {
    const ref = this.overlayRef;
    this.overlayRef = null;
    this.overlaySubs.unsubscribe();
    this.overlaySubs = new Subscription();
    if (ref) ref.dispose();
    if (this.isOpen) this.resetAfterClose();
  }

  private resetAfterClose(): void {
    this.isOpen = false;
    this.hoveredDate = null;
    // Intervalo incompleto (só o 1º clique) volta para o último valor confirmado.
    if (this.isRange && this.rangeStart && !this.rangeEnd) {
      this.rangeStart = this.committedStart;
      this.rangeEnd = this.committedEnd;
      this.displayValue = this.formatRange(this.rangeStart, this.rangeEnd);
      this.generateCalendar();
    }
    this.cdr.markForCheck();
  }

  /** Reposiciona após mudanças de tamanho (anos ↔ dias). */
  private refreshOverlay(): void {
    this.cdr.markForCheck();
    if (this.overlayRef) setTimeout(() => this.overlayRef?.updatePosition());
  }

  private resolveVisibleMonths(): number {
    const n = Math.min(3, Math.max(1, Math.floor(Number(this.numberOfMonths) || 1)));
    if (n > 1 && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      if (window.matchMedia(DS_DP_MOBILE_QUERY).matches) return 1;
    }
    return n;
  }

  /* ═══════════════════════════════════════════
     Range helpers
     ═══════════════════════════════════════════ */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private writeSingleValue(value: any): void {
    let d: Date | null = null;
    if (value instanceof Date) d = value;
    else if (typeof value === 'string') d = this.parseISO(value);

    if (d && !isNaN(d.getTime())) {
      this.selectedDate = d;
      this.viewYear = d.getFullYear();
      this.viewMonth = d.getMonth();
      this.displayValue = this.formatDate(d);
    } else {
      this.selectedDate = null;
      this.displayValue = '';
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private writeRangeValue(value: any): void {
    let start: Date | null = null;
    let end: Date | null = null;
    if (Array.isArray(value)) {
      start = this.toDate(value[0]);
      end = this.toDate(value[1]);
    } else if (value && typeof value === 'object' && !(value instanceof Date)) {
      start = this.toDate(value.start);
      end = this.toDate(value.end);
    } else {
      start = this.toDate(value);
    }
    if (start && end) [start, end] = this.ordered(start, end);

    this.committedStart = this.rangeStart = start;
    this.committedEnd = this.rangeEnd = end;
    this.hoveredDate = null;
    this.selectedDate = start;
    if (start) {
      this.viewYear = start.getFullYear();
      this.viewMonth = start.getMonth();
    }
    this.displayValue = this.formatRange(start, end);
  }

  private commitRange(start: Date | null, end: Date | null): void {
    this.committedStart = this.rangeStart = start;
    this.committedEnd = this.rangeEnd = end;
    this.selectedDate = start;
    this.hoveredDate = null;
    this.displayValue = this.formatRange(start, end);
    this.generateCalendar();
    const out = this.rangeOutput();
    this.onChange(start || end ? out : null);
    this.rangeChange.emit(out);
    this.cdr.markForCheck();
  }

  private rangeOutput(): DateRangeValue {
    return {
      start: this.committedStart ? this.toISO(this.committedStart) : null,
      end: this.committedEnd ? this.toISO(this.committedEnd) : null,
    };
  }

  private onRangeInputBlur(input: HTMLInputElement, value: string): void {
    // 1º clique já marcado e foco foi para o calendário: não mexe no rascunho.
    if (this.isOpen && this.rangeStart && !this.rangeEnd) return;

    if (!value) {
      if (this.committedStart || this.committedEnd) this.commitRange(null, null);
      this.displayValue = '';
      input.value = '';
      return;
    }

    const parts = value
      .split(/\s*[—–]\s*|\s+-\s+|\s+(?:a|até|to)\s+/i)
      .map((p) => p.trim())
      .filter(Boolean);
    const start = parts[0] ? this.parseDateString(parts[0]) : null;
    const end = parts[1] ? this.parseDateString(parts[1]) : null;

    if (start && end && !this.isDisabled(start) && !this.isDisabled(end)) {
      const [a, b] = this.ordered(start, end);
      const changed =
        !this.committedStart ||
        !this.committedEnd ||
        !this.isSameDay(a, this.committedStart) ||
        !this.isSameDay(b, this.committedEnd);
      if (changed) {
        this.viewYear = a.getFullYear();
        this.viewMonth = a.getMonth();
        this.commitRange(a, b);
      }
    }
    this.displayValue = this.formatRange(this.committedStart, this.committedEnd);
    input.value = this.displayValue;
    this.generateCalendar();
  }

  formatRange(start: Date | null, end: Date | null): string {
    if (!start && !end) return '';
    const sep = this.rangeSeparator;
    if (start && !end) return `${this.formatDate(start)}${sep.trimEnd()} `;
    if (!start && end) return `${sep.trimStart()}${this.formatDate(end)}`;
    return `${this.formatDate(start as Date)}${sep}${this.formatDate(end as Date)}`;
  }

  private ordered(a: Date, b: Date): [Date, Date] {
    return a.getTime() <= b.getTime() ? [a, b] : [b, a];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toDate(v: any): Date | null {
    if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
    if (typeof v === 'string') return this.parseISO(v);
    return null;
  }

  /* ═══════════════════════════════════════════
     Calendar grid generation
     ═══════════════════════════════════════════ */
  private generateCalendar(): void {
    const months: CalendarMonthGrid[] = [];
    for (let i = 0; i < this.visibleMonths; i++) {
      const first = new Date(this.viewYear, this.viewMonth + i, 1);
      const year = first.getFullYear();
      const month = first.getMonth();
      months.push({
        year,
        month,
        title: `${this.locale.monthNames[month]} ${year}`,
        days: this.buildMonth(year, month),
      });
    }
    this.monthsView = months;
    this.calendarDays = months[0]?.days ?? [];
  }

  private buildMonth(year: number, month: number): CalendarDay[] {
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const offset = (first.getDay() - this.locale.firstDayOfWeek + 7) % 7;
    const totalCells = Math.ceil((offset + last.getDate()) / 7) * 7;
    const prevLast = new Date(year, month, 0).getDate();
    const bounds = this.rangeBounds();

    const days: CalendarDay[] = [];
    for (let i = offset - 1; i >= 0; i--) {
      days.push(this.mkDay(new Date(year, month - 1, prevLast - i), prevLast - i, false, bounds));
    }
    for (let i = 1; i <= last.getDate(); i++) {
      days.push(this.mkDay(new Date(year, month, i), i, true, bounds));
    }
    for (let i = 1; days.length < totalCells; i++) {
      days.push(this.mkDay(new Date(year, month + 1, i), i, false, bounds));
    }
    return days;
  }

  /** Limites [início, fim] para pintar: confirmado ou provisório (início + hover). */
  private rangeBounds(): [Date | null, Date | null] {
    if (!this.isRange || !this.rangeStart) return [null, null];
    const end = this.rangeEnd ?? this.hoveredDate;
    if (!end) return [this.rangeStart, null];
    return this.ordered(this.rangeStart, end);
  }

  private mkDay(
    date: Date,
    day: number,
    isCurrent: boolean,
    [lo, hi]: [Date | null, Date | null],
  ): CalendarDay {
    const isRangeStart = isCurrent && !!lo && this.isSameDay(date, lo);
    const isRangeEnd = isCurrent && !!hi && this.isSameDay(date, hi);
    const isInRange =
      isCurrent && !!lo && !!hi && date.getTime() > lo.getTime() && date.getTime() < hi.getTime();
    const isSelected = this.isRange
      ? isRangeStart || isRangeEnd
      : !!this.selectedDate && this.isSameDay(date, this.selectedDate);
    return {
      date,
      day,
      isCurrentMonth: isCurrent,
      isToday: this.isSameDay(date, this.today),
      isSelected,
      isDisabled: this.isDisabled(date),
      isInRange,
      isRangeStart,
      isRangeEnd,
    };
  }

  private isDisabled(date: Date): boolean {
    if (this.minDate) {
      const m = this.parseISO(this.minDate);
      if (m && date < m) return true;
    }
    if (this.maxDate) {
      const m = this.parseISO(this.maxDate);
      if (m && date > m) return true;
    }
    return false;
  }

  /* ═══════════════════════════════════════════
     Date formatting (i18n tokens)

     d  → day (no leading zero)      dd → day (two digits)
     o  → day of year (no zeros)     oo → day of year (three digits)
     D  → abbreviated day name       DD → full day name
     m  → month (no leading zero)    mm → month (two digits)
     M  → abbreviated month name     MM → full month name
     y  → year (two digits)          yy → year (four digits)
     ═══════════════════════════════════════════ */
  formatDate(date: Date): string {
    const loc = this.locale;
    const tokenMap: Record<string, string> = {
      DD: loc.dayNames[date.getDay()],
      D: loc.dayNamesShort[date.getDay()],
      oo: String(this.dayOfYear(date)).padStart(3, '0'),
      o: String(this.dayOfYear(date)),
      dd: String(date.getDate()).padStart(2, '0'),
      d: String(date.getDate()),
      MM: loc.monthNames[date.getMonth()],
      M: loc.monthNamesShort[date.getMonth()],
      mm: String(date.getMonth() + 1).padStart(2, '0'),
      m: String(date.getMonth() + 1),
      yy: String(date.getFullYear()),
      y: String(date.getFullYear()).slice(-2),
    };

    return this.dateFormat.replace(/DD|D|oo|o|dd|d|MM|M|mm|m|yy|y/g, (tok) => tokenMap[tok] ?? tok);
  }

  /* ── Helpers ── */
  private dayOfYear(d: Date): number {
    const start = new Date(d.getFullYear(), 0, 0);
    return Math.floor((d.getTime() - start.getTime()) / 86_400_000);
  }

  private isSameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  private getTimezoneOffsetString(date: Date): string {
    const offsetMinutes = date.getTimezoneOffset();
    if (offsetMinutes === 0) return 'Z';
    const sign = offsetMinutes > 0 ? '-' : '+';
    const absMinutes = Math.abs(offsetMinutes);
    const hours = String(Math.floor(absMinutes / 60)).padStart(2, '0');
    const mins = String(absMinutes % 60).padStart(2, '0');
    return `${sign}${hours}:${mins}`;
  }

  private toISO(d: Date): string {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateStr = `${yy}-${mm}-${dd}`;
    if (this.outputFormat === 'datetime') {
      const offsetStr = this.getTimezoneOffsetString(d);
      return `${dateStr}T00:00:00${offsetStr}`;
    }
    return dateStr;
  }

  private parseISO(s: string): Date | null {
    if (!s || typeof s !== 'string') return null;
    const dateStr = s.includes('T') ? s.split('T')[0] : s;
    const p = dateStr.split('-');
    if (p.length !== 3) return null;
    const d = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d.getTime()) ? null : d;
  }

  private parseDateString(val: string): Date | null {
    const nums = val.match(/\d+/g);
    if (!nums) {
      const dt = new Date(val);
      return !isNaN(dt.getTime()) ? dt : null;
    }

    let d = 0,
      m = 0,
      y = 0;
    const rawDigits = nums.join('');

    if (val.includes('-') && nums.length === 3 && nums[0].length === 4) {
      y = parseInt(nums[0], 10);
      m = parseInt(nums[1], 10);
      d = parseInt(nums[2], 10);
    } else if (nums.length === 1 && (rawDigits.length === 8 || rawDigits.length === 6)) {
      d = parseInt(rawDigits.slice(0, 2), 10);
      m = parseInt(rawDigits.slice(2, 4), 10);
      y = parseInt(rawDigits.slice(4), 10);
      if (y < 100) y += 2000;
    } else if (nums.length >= 3) {
      d = parseInt(nums[0], 10);
      m = parseInt(nums[1], 10);
      y = parseInt(nums[2], 10);
      if (y < 100) y += 2000;
    } else if (nums.length === 2 && this.selectedDate) {
      d = parseInt(nums[0], 10);
      m = parseInt(nums[1], 10);
      y = this.selectedDate.getFullYear();
    } else {
      const dt = new Date(val);
      if (!isNaN(dt.getTime())) return dt;
      return null;
    }

    if (m < 1 || m > 12) return null;
    const lastDay = new Date(y, m, 0).getDate();
    if (d < 1 || d > lastDay) return null;

    return new Date(y, m - 1, d);
  }

  private generateYears(): void {
    const startYear = Math.floor(this.viewYear / 10) * 10 - 5;
    this.yearsMatrix = Array.from({ length: 20 }, (_, i) => startYear + i);
  }
}
