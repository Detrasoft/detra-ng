import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { OverlayContainer } from '@angular/cdk/overlay';
import { DatepickerComponent, DateRangeValue } from './datepicker.component';

@Component({
  standalone: true,
  imports: [FormsModule, DatepickerComponent],
  template: `
    <div class="scroller" style="height: 120px; overflow-y: auto">
      <ds-datepicker
        inputId="dp-test"
        [selectionMode]="mode"
        [numberOfMonths]="months"
        [(ngModel)]="value"
        (rangeChange)="ranges.push($event)"
      />
    </div>
  `,
})
class HostComponent {
  @ViewChild(DatepickerComponent) dp!: DatepickerComponent;
  mode: 'single' | 'range' = 'single';
  months: 1 | 2 | 3 = 1;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: any = null;
  ranges: DateRangeValue[] = [];
}

describe('DatepickerComponent (TKNV26_092)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let container: HTMLElement;

  function setup(mode: 'single' | 'range', months: 1 | 2 | 3, value: unknown): void {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.mode = mode;
    host.months = months;
    host.value = value;
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
  }

  function open(): void {
    (fixture.nativeElement.querySelector('#dp-test') as HTMLInputElement).click();
    fixture.detectChanges();
  }

  function panel(): HTMLElement | null {
    return container.querySelector('.ds-datepicker__dropdown');
  }

  function dayButtons(monthIndex = 0): HTMLButtonElement[] {
    const months = container.querySelectorAll('.ds-datepicker__month');
    return Array.from(
      months[monthIndex].querySelectorAll<HTMLButtonElement>(
        '.ds-datepicker__day:not(.ds-datepicker__day--other)',
      ),
    );
  }

  function clickDay(day: number, monthIndex = 0): void {
    dayButtons(monthIndex)[day - 1].click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    container = TestBed.inject(OverlayContainer).getContainerElement();
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('abre no overlay do body, fora do container com scroll', fakeAsync(() => {
    setup('single', 1, '2026-11-10');
    open();
    const p = panel();
    expect(p).withContext('painel no overlay').not.toBeNull();
    expect(fixture.nativeElement.querySelector('.ds-datepicker__dropdown')).toBeNull();
    expect(fixture.nativeElement.querySelector('.scroller').contains(p)).toBeFalse();
    expect(host.dp.isOpen).toBeTrue();
  }));

  it('modo single: seleciona, emite ISO e fecha', fakeAsync(() => {
    setup('single', 1, '2026-11-10');
    open();
    clickDay(15);
    expect(host.value).toBe('2026-11-15');
    expect(host.dp.isOpen).toBeFalse();
    expect(panel()).toBeNull();
    expect(host.dp.displayValue).toBe('15/11/2026');
  }));

  it('fecha ao clicar no backdrop e não reabre no clique seguinte imediato', fakeAsync(() => {
    setup('single', 1, null);
    open();
    const backdrop = container.querySelector('.cdk-overlay-backdrop') as HTMLElement;
    expect(backdrop).not.toBeNull();
    backdrop.click();
    fixture.detectChanges();
    expect(host.dp.isOpen).toBeFalse();
    expect(panel()).toBeNull();

    host.dp.toggleCalendar();
    expect(host.dp.isOpen).withContext('clique logo após o backdrop é ignorado').toBeFalse();
    tick(200);
    host.dp.toggleCalendar();
    fixture.detectChanges();
    expect(host.dp.isOpen).toBeTrue();
    host.dp.closeCalendar();
  }));

  it('fecha com Escape', fakeAsync(() => {
    setup('single', 1, null);
    open();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(host.dp.isOpen).toBeFalse();
  }));

  it('modo range: 1º clique mantém aberto, hover pinta faixa, 2º clique emite e fecha', fakeAsync(() => {
    setup('range', 1, { start: '2026-11-01', end: '2026-11-03' });
    open();
    clickDay(10);
    expect(host.dp.isOpen).toBeTrue();
    expect(host.value).toEqual({ start: '2026-11-01', end: '2026-11-03' });

    dayButtons()[13].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    const inRange = container.querySelectorAll('.ds-datepicker__day--in-range');
    expect(inRange.length).toBe(3); // 11, 12, 13
    expect(container.querySelector('.ds-datepicker__day--range-start')?.textContent?.trim()).toBe('10');
    expect(container.querySelector('.ds-datepicker__day--range-end')?.textContent?.trim()).toBe('14');

    clickDay(14);
    expect(host.value).toEqual({ start: '2026-11-10', end: '2026-11-14' });
    expect(host.ranges).toEqual([{ start: '2026-11-10', end: '2026-11-14' }]);
    expect(host.dp.isOpen).toBeFalse();
    expect(host.dp.displayValue).toBe('10/11/2026 — 14/11/2026');
  }));

  it('modo range: 2ª data anterior à 1ª é ordenada cronologicamente', fakeAsync(() => {
    setup('range', 1, { start: '2026-11-20', end: '2026-11-25' });
    open();
    clickDay(20);
    clickDay(5);
    expect(host.value).toEqual({ start: '2026-11-05', end: '2026-11-20' });
  }));

  it('modo range: fechar com só o 1º clique volta ao valor confirmado', fakeAsync(() => {
    setup('range', 1, { start: '2026-11-01', end: '2026-11-03' });
    open();
    clickDay(10);
    (container.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
    fixture.detectChanges();
    expect(host.dp.rangeStart?.getDate()).toBe(1);
    expect(host.dp.rangeEnd?.getDate()).toBe(3);
    expect(host.dp.displayValue).toBe('01/11/2026 — 03/11/2026');
    expect(host.value).toEqual({ start: '2026-11-01', end: '2026-11-03' });
    tick(200);
  }));

  it('writeValue(null) no range limpa o campo', fakeAsync(() => {
    setup('range', 1, null);
    expect(host.dp.displayValue).toBe('');
    expect(host.dp.rangeStart).toBeNull();
  }));

  it('numberOfMonths: renderiza 2 e 3 meses consecutivos e navega em conjunto', fakeAsync(() => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    setup('range', 3, { start: '2026-11-10', end: '2026-12-02' });
    open();
    const titles = Array.from(container.querySelectorAll('.ds-datepicker__month-title')).map((e) =>
      e.textContent?.trim(),
    );
    expect(titles).toEqual(['Novembro 2026', 'Dezembro 2026', 'Janeiro 2027']);
    expect(container.querySelector<HTMLElement>('.ds-datepicker__dropdown')!.style.getPropertyValue('--ds-dp-months')).toBe('3');

    // intervalo atravessando meses
    clickDay(28, 0);
    clickDay(5, 2);
    expect(host.value).toEqual({ start: '2026-11-28', end: '2027-01-05' });

    open();
    (container.querySelectorAll('.ds-datepicker__nav-btn')[1] as HTMLElement).click();
    fixture.detectChanges();
    const after = Array.from(container.querySelectorAll('.ds-datepicker__month-title')).map((e) =>
      e.textContent?.trim(),
    );
    expect(after).toEqual(['Dezembro 2026', 'Janeiro 2027', 'Fevereiro 2027']);
    host.dp.closeCalendar();
  }));

  it('numberOfMonths colapsa para 1 no mobile (≤ 640px)', fakeAsync(() => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    setup('range', 2, null);
    open();
    expect(host.dp.visibleMonths).toBe(1);
    expect(container.querySelectorAll('.ds-datepicker__month').length).toBe(1);
    host.dp.closeCalendar();
  }));

  it('numberOfMonths fora de 1..3 é limitado', fakeAsync(() => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setup('single', 7 as any, null);
    open();
    expect(host.dp.visibleMonths).toBe(3);
    host.dp.closeCalendar();
  }));

  it('destrói o overlay no ngOnDestroy', fakeAsync(() => {
    setup('single', 1, null);
    open();
    expect(panel()).not.toBeNull();
    fixture.destroy();
    expect(panel()).toBeNull();
  }));
});
