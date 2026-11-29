import {expect} from 'chai';
import {HOTKEY_IGNORE_CONTENT, isIgnoredChange, markHotkeyIgnored} from '@/client/hotkeys/hotkeyIgnore';

// Collects the records of one synchronous change
async function recordsOf(root: Element, change: () => void): Promise<Array<MutationRecord>> {
  const records: Array<MutationRecord> = [];
  const observer = new MutationObserver((list) => records.push(...list));
  observer.observe(root, {subtree: true, childList: true, attributes: true, characterData: true});
  change();
  await Promise.resolve();
  records.push(...observer.takeRecords());
  observer.disconnect();
  return records;
}

describe('hotkeyIgnore', () => {
  it('skips text changes inside marked content, e.g. a ticking clock', async () => {
    const root = document.createElement('div');
    root.innerHTML = `<div ${HOTKEY_IGNORE_CONTENT}><span class="seconds">01</span></div>`;
    const seconds = root.querySelector('.seconds')!;
    const records = await recordsOf(root, () => {
      seconds.textContent = '02';
      seconds.firstChild!.nodeValue = '03';
    });
    expect(records.length).to.be.greaterThan(0);
    expect(records.every(isIgnoredChange)).is.true;
  });

  it('still sees the marked element itself coming and going', async () => {
    const root = document.createElement('div');
    const clock = document.createElement('div');
    clock.setAttribute(HOTKEY_IGNORE_CONTENT, '');
    const records = await recordsOf(root, () => root.appendChild(clock));
    expect(records.some((record) => !isIgnoredChange(record))).is.true;
  });

  it('still sees content changes elsewhere', async () => {
    const root = document.createElement('div');
    const records = await recordsOf(root, () => {
      root.textContent = 'new';
    });
    expect(records.every(isIgnoredChange)).is.false;
  });

  it('skips attribute changes of marked elements only', async () => {
    const root = document.createElement('div');
    const marked = document.createElement('div');
    markHotkeyIgnored(marked);
    const plain = document.createElement('div');
    root.append(marked, plain);
    const markedRecords = await recordsOf(root, () => marked.setAttribute('style', 'opacity: 0.5'));
    expect(markedRecords.every(isIgnoredChange)).is.true;
    const plainRecords = await recordsOf(root, () => plain.setAttribute('style', 'opacity: 0.5'));
    expect(plainRecords.every(isIgnoredChange)).is.false;
  });
});
