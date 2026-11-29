import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { OverlayContainer } from '@angular/cdk/overlay';
import { DropdownComponent } from './dropdown.component';

const OPTIONS = [
  { value: 'food', label: 'Alimentação', icon: 'fa-solid fa-utensils', color: '#f97316' },
  { value: 'fuel', label: 'Combustível', icon: 'fa-solid fa-gas-pump', color: '#2563eb' },
  { value: 'home', label: 'Casa', icon: 'fa-solid fa-house', color: '#16a34a' },
];

@Component({
  standalone: true,
  imports: [FormsModule, DropdownComponent],
  template: `
    <ds-dropdown
      optionLabel="label"
      optionValue="value"
      placeholder="Todas as categorias"
      [multiple]="multiple"
      [options]="options"
      [(ngModel)]="value"
    />
  `,
})
class HostComponent {
  @ViewChild(DropdownComponent) dd!: DropdownComponent;
  multiple = true;
  options = OPTIONS;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: any = null;
}

describe('DropdownComponent [multiple] (TKNV26_092)', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let container: HTMLElement;

  function setup(multiple: boolean, value: unknown): void {
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    host.multiple = multiple;
    host.value = value;
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
  }

  function field(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.ds-dropdown__field');
  }

  function open(): void {
    field().click();
    fixture.detectChanges();
    tick(60);
  }

  function items(): HTMLButtonElement[] {
    return Array.from(container.querySelectorAll<HTMLButtonElement>('.ds-dropdown__item'));
  }

  function clickItem(i: number): void {
    items()[i].click();
    fixture.detectChanges();
    tick();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HostComponent] });
    container = TestBed.inject(OverlayContainer).getContainerElement();
  });

  afterEach(() => fixture?.destroy());

  it('writeValue(null) vira [] e mostra o placeholder', fakeAsync(() => {
    setup(true, null);
    expect(host.dd.selectedValues).toEqual([]);
    expect(host.dd.hasValue).toBeFalse();
    expect(field().textContent).toContain('Todas as categorias');
  }));

  it('alterna itens sem fechar o painel e emite array imutável', fakeAsync(() => {
    setup(true, null);
    open();
    clickItem(0);
    expect(host.value).toEqual(['food']);
    expect(host.dd.isPanelOpen).withContext('continua aberto').toBeTrue();
    const first = host.value;

    clickItem(2);
    expect(host.value).toEqual(['food', 'home']);
    expect(host.value).not.toBe(first);
    expect(container.querySelectorAll('.ds-dropdown__check--on').length).toBe(2);

    clickItem(0);
    expect(host.value).toEqual(['home']);
    expect(host.dd.isPanelOpen).toBeTrue();
    (container.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
    fixture.detectChanges();
    tick(250);
  }));

  it('botão fechado mostra 1º rótulo + badge +N', fakeAsync(() => {
    setup(true, ['food', 'fuel', 'home']);
    fixture.detectChanges();
    const text = field().querySelector('.ds-dropdown__value-text')?.textContent?.trim();
    expect(text).toBe('Alimentação');
    expect(field().querySelector('.ds-dropdown__more')?.textContent?.trim()).toBe('+2');
  }));

  it('com 1 item mostra só o rótulo, sem badge', fakeAsync(() => {
    setup(true, ['fuel']);
    expect(field().querySelector('.ds-dropdown__value-text')?.textContent?.trim()).toBe('Combustível');
    expect(field().querySelector('.ds-dropdown__more')).toBeNull();
  }));

  it('"Limpar" aparece com seleção e zera para []', fakeAsync(() => {
    setup(true, ['food']);
    open();
    const clear = container.querySelector('[data-testid="ds-dropdown-clear"]') as HTMLButtonElement;
    expect(clear).not.toBeNull();
    clear.click();
    fixture.detectChanges();
    tick();
    expect(host.value).toEqual([]);
    expect(container.querySelector('[data-testid="ds-dropdown-clear"]')).toBeNull();
    host.dd['closePanel']();
  }));

  it('modo simples continua escalar e fecha ao selecionar', fakeAsync(() => {
    setup(false, null);
    open();
    clickItem(1);
    expect(host.value).toBe('fuel');
    expect(host.dd.isPanelOpen).toBeFalse();
    expect(container.querySelector('.ds-dropdown__check')).toBeNull();
  }));
});
