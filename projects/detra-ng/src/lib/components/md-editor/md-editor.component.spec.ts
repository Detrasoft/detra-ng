import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MdEditorComponent } from './md-editor.component';

@Component({
  standalone: true,
  imports: [MdEditorComponent, FormsModule],
  template: `<ds-md-editor [(ngModel)]="value"></ds-md-editor>`,
})
class HostComponent {
  value = '';
}

describe('MdEditorComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let editor: MdEditorComponent;
  let area: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    editor = fixture.debugElement.children[0].componentInstance as MdEditorComponent;
    area = editor.editorArea.nativeElement;
  });

  function setHtml(html: string): void {
    area.innerHTML = html;
  }

  function setCaret(node: Node, offset: number): void {
    area.focus();
    const range = document.createRange();
    range.setStart(node, offset);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  function dispatchBeforeInput(inputType: string): InputEvent {
    const event = new InputEvent('beforeinput', {
      inputType,
      cancelable: true,
      bubbles: true,
    });
    area.dispatchEvent(event);
    return event;
  }

  describe('quebras de linha e <br>', () => {
    it('serializa e reabre Enter simples, duplo e triplo', () => {
      setHtml('<p>A</p><p>B</p>');
      const single = editor.htmlToMarkdown(area);
      expect(single).toBe('A\n\nB');
      expect(editor.markdownToHtml(single)).toBe('<p>A</p><p>B</p>');

      setHtml('<p>A</p><p><br></p><p>B</p>');
      const dbl = editor.htmlToMarkdown(area);
      expect(dbl).toBe('A\n\n<br>\n\nB');
      expect(editor.markdownToHtml(dbl)).toBe('<p>A</p><p><br></p><p>B</p>');

      setHtml('<p>A</p><p><br></p><p><br></p><p>B</p>');
      const triple = editor.htmlToMarkdown(area);
      expect(triple).toBe('A\n\n<br>\n\n<br>\n\nB');
      expect(editor.markdownToHtml(triple)).toBe('<p>A</p><p><br></p><p><br></p><p>B</p>');
    });

    it('preserva múltiplos <br> dentro do mesmo parágrafo', () => {
      setHtml('<p>A<br><br>B</p>');
      const md2 = editor.htmlToMarkdown(area);
      expect(md2).toBe('A\n\n<br>\n\nB');
      expect(editor.markdownToHtml(md2)).toBe('<p>A</p><p><br></p><p>B</p>');

      setHtml('<p>A<br><br><br>B</p>');
      const md3 = editor.htmlToMarkdown(area);
      expect(md3).toBe('A\n\n<br>\n\n<br>\n\nB');
      expect(editor.markdownToHtml(md3)).toBe('<p>A</p><p><br></p><p><br></p><p>B</p>');
    });

    it('preserva linha em branco quando Enter acontece perto de <br>', () => {
      setHtml('<p>A<br><br></p><p>B</p>');
      expect(editor.htmlToMarkdown(area)).toBe('A\n\n<br>\n\nB');

      setHtml('<p>A</p><p><br>B</p>');
      expect(editor.htmlToMarkdown(area)).toBe('A\n\n<br>\n\nB');
    });

    it('ignora um único <br> sentinela no fim do parágrafo', () => {
      setHtml('<p>A<br></p><p>B</p>');
      expect(editor.htmlToMarkdown(area)).toBe('A\n\nB');
    });

    it('preserva <br> em blocos aninhados (<p> com lista/parágrafos e <div> aninhado)', () => {
      // Simula a árvore DOM real criada pelo execCommand (sem passar pelo parser HTML5 que fecha <p> antes de <ul>).
      area.innerHTML = '';
      const outer = document.createElement('p');
      const ul = document.createElement('ul');
      const li = document.createElement('li');
      li.textContent = 'Item';
      ul.appendChild(li);
      const p1 = document.createElement('p');
      p1.textContent = 'Para 1';
      const pGap = document.createElement('p');
      pGap.appendChild(document.createElement('br'));
      const p2 = document.createElement('p');
      p2.textContent = 'Para 2';
      outer.append(ul, p1, pGap, p2);
      area.appendChild(outer);
      expect(editor.htmlToMarkdown(area)).toBe('- Item\n\nPara 1\n\n<br>\n\nPara 2');

      setHtml('<div>L1<div><br></div><div>L2</div></div>');
      expect(editor.htmlToMarkdown(area)).toBe('L1\n\n<br>\n\nL2');
    });

    it('tira <ul> e <ol> de dentro de <p> ao usar exec(insertUnorderedList/insertOrderedList)', () => {
      setHtml('<p>Inicio</p><p><br></p><p>Item</p>');
      const target = area.lastElementChild!.firstChild!;
      setCaret(target, 2);
      editor.exec('insertUnorderedList');
      expect(area.querySelector('p > ul')).toBeNull();
      expect(area.querySelector(':scope > ul > li')?.textContent).toBe('Item');

      setHtml('<p>Inicio</p><p><br></p><p>Item</p>');
      const targetOl = area.lastElementChild!.firstChild!;
      setCaret(targetOl, 2);
      editor.exec('insertOrderedList');
      expect(area.querySelector('p > ol')).toBeNull();
      expect(area.querySelector(':scope > ol > li')?.textContent).toBe('Item');
    });

    it('mantém <br> dentro de <li>, .md-check-item e <h2>', () => {
      setHtml('<ul><li>Linha 1<br>Linha 2</li><li>Outro</li></ul>');
      const ulMd = editor.htmlToMarkdown(area);
      expect(ulMd).toBe('- Linha 1<br>Linha 2\n- Outro');
      expect(editor.markdownToHtml(ulMd)).toBe('<ul><li>Linha 1<br>Linha 2</li><li>Outro</li></ul>');

      setHtml('<div class="md-check-item"><input type="checkbox" contenteditable="false">A<br>B</div>');
      const checkMd = editor.htmlToMarkdown(area);
      expect(checkMd).toBe('- [ ] A<br>B');
      expect(editor.markdownToHtml(checkMd)).toContain('A<br>B</div>');

      setHtml('<h2>Tit<br>Sub</h2>');
      const h2Md = editor.htmlToMarkdown(area);
      expect(h2Md).toBe('## Tit<br>Sub');
      expect(editor.markdownToHtml(h2Md)).toBe('<h2>Tit<br>Sub</h2>');
    });

    it('mantém formatação inline (negrito, sublinhado, cor) atravessando <br>', () => {
      setHtml('<p><strong>A<br>B</strong></p>');
      const boldMd = editor.htmlToMarkdown(area);
      expect(boldMd).toBe('**A**\n**B**');
      expect(editor.markdownToHtml(boldMd)).toBe('<p><strong>A</strong><br><strong>B</strong></p>');

      setHtml('<p><u>A<br>B</u></p>');
      const uMd = editor.htmlToMarkdown(area);
      expect(uMd).toBe('<u>A</u>\n<u>B</u>');
      expect(editor.markdownToHtml(uMd)).toBe('<p><u>A</u><br><u>B</u></p>');

      setHtml('<p><span style="color:#e11d48">A<br>B</span></p>');
      const cMd = editor.htmlToMarkdown(area);
      expect(cMd).toBe('<span style="color:#e11d48">A</span>\n<span style="color:#e11d48">B</span>');
      expect(editor.markdownToHtml(cMd)).toBe(
        '<p><span style="color:#e11d48">A</span><br><span style="color:#e11d48">B</span></p>',
      );
    });

    it('trata zero-width space em parágrafo vazio como linha em branco', () => {
      setHtml('<p>Antes</p><p>\u200B<br></p><p>Depois</p>');
      expect(editor.htmlToMarkdown(area)).toBe('Antes\n\n<br>\n\nDepois');
    });

    it('preserva linha em branco inicial antes de texto ou lista', () => {
      setHtml('<p><br></p><p>Inicio</p>');
      const md = editor.htmlToMarkdown(area);
      expect(md).toBe('<br>\n\nInicio');
      expect(editor.markdownToHtml(md)).toBe('<p><br></p><p>Inicio</p>');

      setHtml('<p><br></p><ul><li>Item</li></ul>');
      const mdList = editor.htmlToMarkdown(area);
      expect(mdList).toBe('<br>\n\n- Item');
      expect(editor.markdownToHtml(mdList)).toBe('<p><br></p><ul><li>Item</li></ul>');
    });

    it('retorna string vazia quando o editor só tem <p><br></p>', () => {
      setHtml('<p><br></p>');
      expect(editor.htmlToMarkdown(area)).toBe('');
    });

    it('preserva checklist vazio (- [ ])', () => {
      setHtml('<div class="md-check-item"><input type="checkbox" contenteditable="false"><br></div>');
      expect(editor.htmlToMarkdown(area)).toBe('- [ ]');
    });

    it('separa blocos corretamente em markdownToHtml sem perder <br>', () => {
      expect(editor.markdownToHtml('## Titulo\nTexto')).toBe('<h2>Titulo</h2><p>Texto</p>');
      expect(editor.markdownToHtml('- Item\nTexto')).toBe('<ul><li>Item</li></ul><p>Texto</p>');
      expect(editor.markdownToHtml('Texto\n- Item')).toBe('<p>Texto</p><ul><li>Item</li></ul>');
      expect(editor.markdownToHtml('- [ ] A\n- [ ] B')).toBe(
        '<div class="md-check-item"><input type="checkbox" contenteditable="false">A</div>' +
          '<div class="md-check-item"><input type="checkbox" contenteditable="false">B</div>',
      );
      expect(editor.markdownToHtml('A\n<br>\nB')).toBe('<p>A<br><br>B</p>');
      expect(editor.markdownToHtml('A<br>\nB')).toBe('<p>A<br>B</p>');
      expect(editor.markdownToHtml('---\nTexto')).toBe('<hr><p>Texto</p>');
    });
  });

  describe('Backspace no primeiro item de lista', () => {
    it('remove o marcador e mantém <p><br></p> acima em lista com marcadores', () => {
      setHtml('<p>Acima</p><p><br></p><ul><li>Item 1</li><li>Item 2</li></ul>');
      const firstLi = area.querySelector('ul > li')!;
      setCaret(firstLi.firstChild!, 0);

      const ev = dispatchBeforeInput('deleteContentBackward');
      expect(ev.defaultPrevented).toBeTrue();
      expect(area.innerHTML).toBe('<p>Acima</p><p><br></p><p>Item 1</p><ul><li>Item 2</li></ul>');
      expect(editor.active.ul).toBeFalse();
      expect(editor.htmlToMarkdown(area)).toBe('Acima\n\n<br>\n\nItem 1\n\n- Item 2');
      expect(host.value).toBe('Acima\n\n<br>\n\nItem 1\n\n- Item 2');
    });

    it('remove <ul> quando o primeiro item é o único da lista', () => {
      setHtml('<p>Acima</p><p><br></p><ul><li>Item 1</li></ul>');
      const firstLi = area.querySelector('ul > li')!;
      setCaret(firstLi.firstChild!, 0);

      const ev = dispatchBeforeInput('deleteContentBackward');
      expect(ev.defaultPrevented).toBeTrue();
      expect(area.querySelector('ul')).toBeNull();
      expect(area.innerHTML).toBe('<p>Acima</p><p><br></p><p>Item 1</p>');
    });

    it('transforma primeiro item vazio em <p><br></p> com ou sem outros itens', () => {
      setHtml('<ul><li><br></li><li>Item 2</li></ul>');
      setCaret(area.querySelector('ul > li')!, 0);
      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeTrue();
      expect(area.innerHTML).toBe('<p><br></p><ul><li>Item 2</li></ul>');

      setHtml('<ul><li><br></li></ul>');
      setCaret(area.querySelector('ul > li')!, 0);
      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeTrue();
      expect(area.innerHTML).toBe('<p><br></p>');
    });

    it('preserva formatação inline ao tirar o primeiro item da lista', () => {
      setHtml('<ul><li><strong>Item 1</strong></li></ul>');
      const textNode = area.querySelector('strong')!.firstChild!;
      setCaret(textNode, 0);

      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeTrue();
      expect(area.innerHTML).toBe('<p><strong>Item 1</strong></p>');
    });

    it('remove a numeração no primeiro item de lista ordenada', () => {
      setHtml('<p><br></p><ol><li>Um</li><li>Dois</li></ol>');
      setCaret(area.querySelector('ol > li')!.firstChild!, 0);

      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeTrue();
      expect(area.innerHTML).toBe('<p><br></p><p>Um</p><ol><li>Dois</li></ol>');
      expect(editor.active.ol).toBeFalse();
    });

    it('não intercepta Backspace no meio do primeiro item, no segundo item ou após <br>', () => {
      setHtml('<ul><li>Item 1</li><li>Item 2</li></ul>');
      const lis = area.querySelectorAll('li');

      setCaret(lis[0].firstChild!, 2);
      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeFalse();

      setCaret(lis[1].firstChild!, 0);
      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeFalse();

      setHtml('<ul><li>A<br>B</li></ul>');
      const li = area.querySelector('li')!;
      setCaret(li.lastChild!, 0);
      expect(dispatchBeforeInput('deleteContentBackward').defaultPrevented).toBeFalse();
    });
  });

  describe('undo e redo', () => {
    function dispatchKey(key: string, mods: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {}): KeyboardEvent {
      const event = new KeyboardEvent('keydown', {
        key,
        cancelable: true,
        bubbles: true,
        ...mods,
      });
      area.dispatchEvent(event);
      return event;
    }

    function simulateTyping(text: string): void {
      area.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: text, cancelable: true, bubbles: true }));
      const sel = window.getSelection();
      if (sel && sel.rangeCount && area.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const node = document.createTextNode(text);
        range.insertNode(node);
        range.setStartAfter(node);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        area.appendChild(document.createTextNode(text));
      }
      editor.onEditorInput();
    }

    it('começa com canUndo/canRedo falsos e botões desabilitados', () => {
      fixture.detectChanges();
      const undoBtn = fixture.nativeElement.querySelector('button[data-action="undo"]') as HTMLButtonElement;
      const redoBtn = fixture.nativeElement.querySelector('button[data-action="redo"]') as HTMLButtonElement;
      expect(editor.canUndo).toBeFalse();
      expect(editor.canRedo).toBeFalse();
      expect(undoBtn.disabled).toBeTrue();
      expect(redoBtn.disabled).toBeTrue();
    });

    it('desfaz e refaz digitação preservando host.value', () => {
      setHtml('<p>Inicial</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 7);

      simulateTyping(' + texto');
      expect(host.value).toBe('Inicial + texto');
      expect(editor.canUndo).toBeTrue();
      expect(editor.canRedo).toBeFalse();

      expect(editor.undo()).toBeTrue();
      expect(area.innerHTML).toBe('<p>Inicial</p>');
      expect(host.value).toBe('Inicial');
      expect(editor.canUndo).toBeFalse();
      expect(editor.canRedo).toBeTrue();

      expect(editor.redo()).toBeTrue();
      expect(host.value).toBe('Inicial + texto');
      expect(editor.canUndo).toBeTrue();
      expect(editor.canRedo).toBeFalse();
    });

    it('agrupa digitação rápida e separa passos após ação discreta', () => {
      setHtml('<p>A</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 1);

      simulateTyping('B');
      simulateTyping('C');
      expect(host.value).toBe('ABC');

      // Ação discreta (negrito via seleção) cria novo passo
      const range = document.createRange();
      range.selectNodeContents(area.firstChild!);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      editor.exec('bold');
      expect(host.value).toBe('**ABC**');

      editor.undo();
      expect(host.value).toBe('ABC');
      editor.undo();
      expect(host.value).toBe('A');
      expect(editor.canUndo).toBeFalse();
    });

    it('desfaz e refaz colagem de blocos Markdown', () => {
      setHtml('<p>Antes</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 5);

      const data = new DataTransfer();
      data.setData('text/plain', '## Título\n\n- Um\n- Dois');
      const pasteEvent = new ClipboardEvent('paste', { clipboardData: data, cancelable: true, bubbles: true });
      area.dispatchEvent(pasteEvent);

      expect(host.value).toContain('## Título');
      expect(host.value).toContain('- Um');

      editor.undo();
      expect(area.innerHTML).toBe('<p>Antes</p>');
      expect(host.value).toBe('Antes');

      editor.redo();
      expect(host.value).toContain('## Título');
      expect(host.value).toContain('- Dois');
    });

    it('desfaz e refaz formatações (lista, checklist, título, cor)', () => {
      setHtml('<p>Texto</p>');
      editor.resetHistory();
      const textNode = area.firstChild!.firstChild!;
      setCaret(textNode, 0);

      editor.setHeading('H2');
      expect(host.value).toBe('## Texto');
      editor.undo();
      expect(host.value).toBe('Texto');
      editor.redo();
      expect(host.value).toBe('## Texto');

      editor.undo();
      setCaret(area.firstChild!.firstChild!, 0);
      editor.exec('insertUnorderedList');
      expect(host.value).toBe('- Texto');
      editor.undo();
      expect(host.value).toBe('Texto');

      setCaret(area.firstChild!.firstChild!, 0);
      editor.insertChecklist();
      expect(host.value).toBe('- [ ] Texto');
      editor.undo();
      expect(host.value).toBe('Texto');

      const range = document.createRange();
      range.setStart(area.firstChild!.firstChild!, 0);
      range.setEnd(area.firstChild!.firstChild!, 5);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      editor.applyTextColor('#e11d48');
      expect(host.value).toBe('<span style="color:#e11d48">Texto</span>');
      editor.undo();
      expect(host.value).toBe('Texto');
      editor.redo();
      expect(host.value).toBe('<span style="color:#e11d48">Texto</span>');
    });

    it('desfaz e refaz Backspace no primeiro item de lista após <p><br></p>', () => {
      setHtml('<p>Acima</p><p><br></p><ul><li>Item 1</li><li>Item 2</li></ul>');
      editor.resetHistory();
      setCaret(area.querySelector('ul > li')!.firstChild!, 0);

      const ev = dispatchBeforeInput('deleteContentBackward');
      expect(ev.defaultPrevented).toBeTrue();
      expect(host.value).toBe('Acima\n\n<br>\n\nItem 1\n\n- Item 2');

      editor.undo();
      expect(area.innerHTML).toBe('<p>Acima</p><p><br></p><ul><li>Item 1</li><li>Item 2</li></ul>');
      expect(host.value).toBe('Acima\n\n<br>\n\n- Item 1\n- Item 2');

      editor.redo();
      expect(area.innerHTML).toBe('<p>Acima</p><p><br></p><p>Item 1</p><ul><li>Item 2</li></ul>');
      expect(host.value).toBe('Acima\n\n<br>\n\nItem 1\n\n- Item 2');
    });

    it('desfaz e refaz marcar/desmarcar checkbox da checklist', () => {
      setHtml('<div class="md-check-item"><input type="checkbox" contenteditable="false">Tarefa</div>');
      editor.resetHistory();
      const box = area.querySelector('input[type="checkbox"]') as HTMLInputElement;
      box.checked = true;
      box.dispatchEvent(new Event('change', { bubbles: true }));
      expect(host.value).toBe('- [x] Tarefa');

      editor.undo();
      expect((area.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBeFalse();
      expect(host.value).toBe('- [ ] Tarefa');

      editor.redo();
      expect((area.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBeTrue();
      expect(host.value).toBe('- [x] Tarefa');
    });

    it('descarta o ramo de redo ao fazer nova edição depois de undo', () => {
      setHtml('<p>A</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 1);
      simulateTyping('B');
      editor.undo();
      expect(editor.canRedo).toBeTrue();

      setCaret(area.firstChild!.firstChild!, 1);
      simulateTyping('C');
      expect(host.value).toBe('AC');
      expect(editor.canRedo).toBeFalse();
    });

    it('responde a Ctrl+Z, Cmd+Z, Ctrl+Shift+Z, Cmd+Shift+Z e Ctrl+Y', () => {
      setHtml('<p>Base</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 4);
      simulateTyping(' 1');
      expect(host.value).toBe('Base 1');

      expect(dispatchKey('z', { ctrlKey: true }).defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base');

      expect(dispatchKey('z', { ctrlKey: true, shiftKey: true }).defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base 1');

      expect(dispatchKey('z', { metaKey: true }).defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base');

      expect(dispatchKey('z', { metaKey: true, shiftKey: true }).defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base 1');

      editor.undo();
      expect(dispatchKey('y', { ctrlKey: true }).defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base 1');
    });

    it('responde a beforeinput historyUndo e historyRedo', () => {
      setHtml('<p>Base</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 4);
      simulateTyping('!');

      expect(dispatchBeforeInput('historyUndo').defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base');

      expect(dispatchBeforeInput('historyRedo').defaultPrevented).toBeTrue();
      expect(host.value).toBe('Base!');
    });

    it('funciona pelos botões Desfazer e Refazer da barra', () => {
      setHtml('<p>Base</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 4);
      simulateTyping('!');
      fixture.detectChanges();

      const undoBtn = fixture.nativeElement.querySelector('button[data-action="undo"]') as HTMLButtonElement;
      const redoBtn = fixture.nativeElement.querySelector('button[data-action="redo"]') as HTMLButtonElement;
      expect(undoBtn.disabled).toBeFalse();
      expect(redoBtn.disabled).toBeTrue();

      undoBtn.click();
      fixture.detectChanges();
      expect(host.value).toBe('Base');
      expect(undoBtn.disabled).toBeTrue();
      expect(redoBtn.disabled).toBeFalse();

      redoBtn.click();
      fixture.detectChanges();
      expect(host.value).toBe('Base!');
      expect(undoBtn.disabled).toBeFalse();
      expect(redoBtn.disabled).toBeTrue();
    });

    it('ignora snapshots intermediários durante composição IME', () => {
      setHtml('<p>A</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 1);

      area.dispatchEvent(new CompositionEvent('compositionstart'));
      simulateTyping('´');
      expect(editor.canUndo).toBeFalse();
      area.dispatchEvent(new CompositionEvent('compositionend'));
      expect(editor.canUndo).toBeTrue();
      editor.undo();
      expect(host.value).toBe('A');
    });

    it('desabilita undo/redo quando disabled = true', () => {
      setHtml('<p>Base</p>');
      editor.resetHistory();
      setCaret(area.firstChild!.firstChild!, 4);
      simulateTyping('!');
      expect(editor.canUndo).toBeTrue();

      editor.disabled = true;
      expect(editor.canUndo).toBeFalse();
      expect(editor.canRedo).toBeFalse();
      expect(editor.undo()).toBeFalse();
      expect(editor.redo()).toBeFalse();
      expect(host.value).toBe('Base!');
    });
  });
});
