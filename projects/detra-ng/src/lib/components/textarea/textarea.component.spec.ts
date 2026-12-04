import { Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { TextareaComponent } from './textarea.component';

@Component({
  standalone: true,
  imports: [TextareaComponent, FormsModule],
  template: `
    <div style="width: 320px">
      <ds-textarea
        label="Complemento"
        [rows]="rows"
        [autoResize]="auto"
        [maxRows]="maxRows"
        [collapsible]="collapsible"
        [(ngModel)]="text"
        (expandedChange)="events.push($event)"
      />
    </div>
  `,
})
class HostComponent {
  rows = 2;
  auto = false;
  maxRows = 0;
  collapsible = false;
  text = '';
  events: boolean[] = [];
}

describe('TextareaComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const field = () => fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
  const toggle = () => fixture.nativeElement.querySelector('.ds-textarea__toggle') as HTMLButtonElement | null;
  const wrapper = () => fixture.nativeElement.querySelector('.ds-textarea-wrapper') as HTMLElement;

  function type(text: string) {
    field().value = text;
    field().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
  });

  it('padrão: rótulo visível, linhas fixas e sem botão', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(toggle()).toBeNull();
    expect(fixture.nativeElement.querySelector('.ds-textarea__label').textContent).toContain('Complemento');
    expect(field().rows).toBe(2);
    type('a\nb\nc\nd\ne\nf');
    expect(field().style.height).toBe('');
  }));

  it('autoResize cresce para baixo com o texto, sem rolagem', fakeAsync(() => {
    host.auto = true;
    fixture.detectChanges();
    tick();
    const before = field().getBoundingClientRect().height;
    type('linha 1\nlinha 2\nlinha 3\nlinha 4\nlinha 5\nlinha 6');
    const after = field().getBoundingClientRect().height;
    expect(after).toBeGreaterThan(before * 2);
    expect(field().style.overflowY).toBe('hidden');
    expect(field().scrollHeight).toBeLessThanOrEqual(field().clientHeight + 1);
    type('curto');
    expect(field().getBoundingClientRect().height).toBeCloseTo(before, 0);
  }));

  it('autoResize com maxRows para de crescer e passa a rolar', fakeAsync(() => {
    host.auto = true;
    host.maxRows = 3;
    fixture.detectChanges();
    tick();
    type('1\n2\n3');
    const three = field().getBoundingClientRect().height;
    type('1\n2\n3\n4\n5\n6\n7\n8');
    expect(field().getBoundingClientRect().height).toBeCloseTo(three, 0);
    expect(field().style.overflowY).toBe('auto');
  }));

  it('collapsible começa recolhido; o clique abre, foca e o blur vazio recolhe', fakeAsync(() => {
    host.collapsible = true;
    fixture.detectChanges();
    tick();
    expect(toggle()!.textContent).toContain('Complemento');
    expect(toggle()!.getAttribute('aria-expanded')).toBe('false');
    expect(wrapper().classList).not.toContain('ds-textarea--expanded');
    expect(field().tabIndex).toBe(-1);

    toggle()!.click();
    fixture.detectChanges();
    tick();
    expect(wrapper().classList).toContain('ds-textarea--expanded');
    expect(wrapper().classList).not.toContain('ds-textarea--settled'); // ainda deslizando
    expect(document.activeElement).toBe(field());
    expect(host.events).toEqual([true]);
    tick(300);
    fixture.detectChanges();
    expect(wrapper().classList).toContain('ds-textarea--settled'); // aberto: cresce sem transição

    field().dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(wrapper().classList).not.toContain('ds-textarea--expanded');
    expect(host.events).toEqual([true, false]);
  }));

  it('collapsible com texto abre expandido e, recolhido, mostra o resumo', fakeAsync(() => {
    host.collapsible = true;
    host.text = 'Paciente relata piora noturna';
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    tick();
    expect(wrapper().classList).toContain('ds-textarea--expanded');
    expect(field().value).toBe('Paciente relata piora noturna');

    field().dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(wrapper().classList).toContain('ds-textarea--expanded'); // com texto não recolhe sozinho

    expect(wrapper().classList).toContain('ds-textarea--settled'); // veio aberto, sem animação
    toggle()!.click();
    fixture.detectChanges();
    expect(wrapper().classList).not.toContain('ds-textarea--expanded');
    expect(fixture.nativeElement.querySelector('.ds-textarea__toggle-preview').textContent).toContain(
      'piora noturna',
    );
  }));

  it('digitar atualiza o ngModel', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    type('abc');
    expect(host.text).toBe('abc');
  }));
});
