import { AVATARS, findRoom } from '../../shared/rooms.js';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function createDialogs(dialog, content, onClose) {
  let previousFocus;
  let pending;
  dialog.addEventListener('close', () => {
    pending?.(false);
    pending = null;
    previousFocus?.focus();
    onClose?.();
  });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } });
  function open(title) {
    if (!dialog.open) previousFocus = document.activeElement;
    content.replaceChildren();
    const heading = element('h2', title);
    heading.id = 'dialog-title';
    content.append(heading);
    dialog.setAttribute('aria-labelledby', 'dialog-title');
    if (!dialog.open) dialog.showModal();
  }
  function button(label, callback, style = 'button-primary') {
    const node = element('button', label, `button ${style}`);
    node.addEventListener('click', callback);
    return node;
  }
  return {
    close: () => dialog.close(),
    confirm(title, description, actionLabel) {
      open(title);
      content.append(element('p', description));
      return new Promise((resolve) => {
        pending = resolve;
        const actions = element('div', '', 'dialog-actions');
        actions.append(button('先不', () => dialog.close(), 'button-secondary'), button(actionLabel, () => { pending = null; resolve(true); dialog.close(); }));
        content.append(actions);
      });
    },
    avatars(selected, onSelect) {
      open('个人形象');
      content.append(element('p', '选择你在场景中使用的角色。各馆按所选形象统计。'));
      const options = element('div', '', 'avatar-options');
      for (const choice of AVATARS) {
        const option = button('', () => { dialog.close(); onSelect(choice.id); }, 'button-secondary');
        option.dataset.avatar = choice.id;
        option.setAttribute('aria-pressed', String(choice.id === selected));
        const swatch = element('span', '', 'avatar-swatch');
        swatch.setAttribute('aria-hidden', 'true');
        const labels = element('span', '', 'avatar-option-label');
        labels.append(element('strong', choice.name), element('small', choice.detail));
        option.append(swatch, labels);
        options.append(option);
      }
      content.append(options);
    },
    about() {
      open('总有一盏灯，为你亮着。');
      content.append(element('p', '你是一位走进校园的读者。点击前方空地，人物会绕开桌墙走过去，到达后停下。也可用 WASD 移动，拖动环顾，滚轮或双指调整距离。'));
      content.append(element('p', '点击空椅子可以走到座位旁。走近后再点椅子，也可以点“坐下阅读”或按 E。满座时可加入等候，轮到后会为你保留座位 60 秒。'));
      content.append(element('p', '其他人物来自当前房间的真实匿名会话。状态约每 0.65 秒更新，关闭页面后最多约 75 秒回收位置。这里没有摄像头，也没有聊天。'));
      content.append(element('p', '阅读足迹只保存在这台设备。关掉网页会停止计时，未结束的阅读不会自动保存。环境音是随应用附带的实录，默认关闭。'));
      const credits = [
        ['Glaneur de sons', 'Campfire sound ambience', 'Campfire_sound_ambience.ogg', 'by'],
        ['Fiver, der Hellseher', 'Heavy Rain in Summer', 'Heavy_Rain_in_Summer.ogg', 'by-sa'],
        ['ZooFari', 'Water drops dripping', 'Water_drops_dripping.ogg', 'by-sa'],
      ];
      for (const [author, title, file, licenseCode] of credits) {
        const credit = element('p', author + ' 的录音，已剪辑和调整音量。');
        const recording = element('a', title);
        recording.href = 'https://commons.wikimedia.org/wiki/File:' + file;
        const license = element('a', 'CC ' + licenseCode.toUpperCase() + ' 3.0');
        license.href = 'https://creativecommons.org/licenses/' + licenseCode + '/3.0/';
        credit.append(' ', recording, ' · ', license);
        content.append(credit);
      }
      content.append(button('找个位置坐下', () => dialog.close()));
    },
    history(records, onClear) {
      open('在灯下，读过的时光');
      content.append(element('p', '阅读足迹保存在本机，不会上传书名或阅读记录。'));
      if (!records.length) content.append(element('p', '这里还没有记录。选个座位，读几页书，第一张阅读小票就会留在这里。'));
      else {
        const list = element('ul', '', 'record-list');
        for (const record of records) {
          const row = element('li');
          const details = element('div');
          details.append(element('strong', record.title || '一段安静的阅读'), element('small', `${new Date(record.endedAt).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })} · ${findRoom(record.roomId)?.name || '阅览室'} · ${record.completed ? '完成目标' : '提前结束'}`));
          row.append(details, element('span', `${Math.floor(record.seconds / 60)} 分 ${record.seconds % 60} 秒`, 'record-time'));
          list.append(row);
        }
        content.append(list, button('清空本机记录', onClear, 'button-danger'));
      }
    },
    receipt(record, isSaved) {
      open(record.completed ? '今天，也认真读过了。' : '读过的每一页，都算数。');
      const receipt = element('div', '', 'receipt');
      receipt.append(element('small', '灯下 · 阅读小票'));
      receipt.append(element('strong', String(Math.floor(record.seconds / 60)), 'receipt-minutes'));
      receipt.append(element('small', `分钟 ${record.seconds % 60} 秒`));
      receipt.append(element('div', record.title || '一段安静的阅读', 'receipt-title'));
      receipt.append(element('small', `${findRoom(record.roomId)?.name || '阅览室'} · ${new Date(record.endedAt).toLocaleDateString('zh-CN')}`));
      receipt.append(element('div', '今日已读', 'receipt-stamp'));
      content.append(receipt, element('p', isSaved ? '这段时光已留在本机的阅读足迹里。' : '本机暂时无法保存，请保留这张小票。'));
      content.append(button('再读一会儿', () => dialog.close()));
    },
    shareFallback(url) {
      open('邀请朋友来坐一会儿');
      content.append(element('p', '复制下面的地址，就能邀请朋友进入同一间阅览室。'));
      const input = element('input');
      input.value = url;
      input.readOnly = true;
      input.setAttribute('aria-label', '阅览室分享地址');
      input.style.width = '100%';
      content.append(input);
      input.focus();
      input.select();
    },
  };
}
