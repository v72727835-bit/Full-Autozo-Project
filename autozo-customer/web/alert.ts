interface AlertButton {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

/** The phone's question box, as a small window on the page. Esc is the same as the cancel button. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    const list = buttons?.length ? buttons : [{ text: 'OK' }];
    const box = document.createElement('dialog');
    const head = document.createElement('h2');
    head.id = 'alert-title';
    head.textContent = title;
    box.setAttribute('aria-labelledby', head.id);
    box.append(head);
    if (message) {
      const p = document.createElement('p');
      p.textContent = message;
      box.append(p);
    }
    const close = (b?: AlertButton) => {
      box.close();
      box.remove();
      b?.onPress?.();
    };
    const foot = document.createElement('footer');
    for (const b of list) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = b.text ?? 'OK';
      if (b.style === 'destructive') el.className = 'danger';
      else if (b.style !== 'cancel') el.className = 'main';
      el.onclick = () => close(b);
      foot.append(el);
    }
    box.append(foot);
    box.oncancel = e => {
      e.preventDefault();
      close(list.find(b => b.style === 'cancel'));
    };
    document.body.append(box);
    box.showModal();
  },
};
