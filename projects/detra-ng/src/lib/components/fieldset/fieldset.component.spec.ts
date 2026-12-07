import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FieldsetComponent, FieldsetContentDirective } from './fieldset.component';

@Component({
  standalone: true,
  imports: [FieldsetComponent, FieldsetContentDirective, ReactiveFormsModule],
  template: `
    <ds-fieldset
      legend="Possui deficiência?"
      description="Marque para descrever"
      offHint="Nenhuma informada"
      [locked]="locked"
      lockedHint="Há itens na lista"
      [formControl]="ctrl"
    >
      <p class="projected">Detalhes</p>
      <ng-template dsFieldsetContent><p class="lazy">Pesado</p></ng-template>
    </ds-fieldset>
    <ds-fieldset class="static" legend="Sempre aberto" [toggleable]="false">
      <p class="always">Conteúdo</p>
    </ds-fieldset>
  `,
})
class HostComponent {
  ctrl = new FormControl(false, { nonNullable: true });
  locked = false;
}

describe('FieldsetComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  const root = () => fixture.nativeElement as HTMLElement;
  const input = () => root().querySelector('ds-fieldset input') as HTMLInputElement;
  const body = () => root().querySelector('ds-fieldset .ds-fieldset__body') as HTMLElement;
  const hint = () => root().querySelector('ds-fieldset .ds-fieldset__hint')?.textContent?.trim();

  function click() {
    input().click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('começa fechado, inerte e sem criar o conteúdo preguiçoso', () => {
    expect(input().checked).toBeFalse();
    expect(input().getAttribute('role')).toBe('switch');
    expect(input().getAttribute('aria-expanded')).toBe('false');
    expect(body().hasAttribute('inert')).toBeTrue();
    expect(root().querySelector('.lazy')).toBeNull();
    expect(hint()).toBe('Nenhuma informada');
  });

  it('marcar abre a seção, cria o conteúdo e atualiza o form', () => {
    click();
    expect(host.ctrl.value).toBeTrue();
    expect(body().hasAttribute('inert')).toBeFalse();
    expect(input().getAttribute('aria-expanded')).toBe('true');
    expect(root().querySelector('.lazy')).not.toBeNull();
    expect(hint()).toBe('Marque para descrever');

    click();
    expect(host.ctrl.value).toBeFalse();
    // Criado uma vez, continua criado (só escondido).
    expect(root().querySelector('.lazy')).not.toBeNull();
    expect(body().hasAttribute('inert')).toBeTrue();
  });

  it('valor vindo do form abre a seção', () => {
    host.ctrl.setValue(true);
    fixture.detectChanges();
    expect(input().checked).toBeTrue();
    expect(root().querySelector('.lazy')).not.toBeNull();
  });

  it('travado não deixa desmarcar e mostra o motivo', () => {
    host.ctrl.setValue(true);
    host.locked = true;
    fixture.detectChanges();
    expect(input().disabled).toBeTrue();
    expect(hint()).toBe('Há itens na lista');
    const cmp = fixture.debugElement.children[0].componentInstance as FieldsetComponent;
    cmp.toggle(false);
    expect(host.ctrl.value).toBeTrue();
  });

  it('form desabilitado desabilita o seletor', () => {
    host.ctrl.disable();
    fixture.detectChanges();
    expect(input().disabled).toBeTrue();
  });

  it('sem seletor fica sempre aberto', () => {
    const el = root().querySelector('ds-fieldset.static') as HTMLElement;
    expect(el.querySelector('input')).toBeNull();
    expect(el.querySelector('.ds-fieldset__body')!.hasAttribute('inert')).toBeFalse();
    expect(el.querySelector('.always')).not.toBeNull();
  });
});
