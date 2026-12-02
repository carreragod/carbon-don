import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  formatInboundWithAttachments,
  isImageFile,
  pruneOldInboxMedia,
  saveInboundAttachment,
  validateOutboundFiles,
} from '../src/core/media.ts';

describe('Media helpers', () => {
  it('saves inbound image into dated inbox dir and prunes expired directories', () => {
    const home = mkdtempSync(join(tmpdir(), 'cd-media-'));
    try {
      const saved = saveInboundAttachment(home, 'shot.png', Buffer.from('fake-png'));
      assert.ok(existsSync(saved));
      assert.match(saved, /media\/inbox\/\d{8}\/.*shot\.png$/);

      // 把日期目录改回 10 天前，验证 prune 清理生效
      const dayDir = join(saved, '..');
      const old = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      utimesSync(dayDir, old, old);
      const removed = pruneOldInboxMedia(home, 7);
      assert.equal(removed, 1);
      assert.equal(existsSync(saved), false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it('formats inbound text and image/file paths clearly and reports failed downloads', () => {
    const imgOnly = formatInboundWithAttachments('', [
      { name: 'a.png', url: 'https://x/a.png', isImage: true, localPath: '/tmp/a.png' },
    ]);
    assert.equal(imgOnly.failedNames.length, 0);
    assert.match(imgOnly.text, /^图片在: \/tmp\/a\.png\n请直接读取查看以上图片。$/);

    const mixed = formatInboundWithAttachments('帮我看下报错', [
      { name: 'err.png', url: 'https://x/err.png', isImage: true, localPath: '/tmp/err.png' },
      { name: 'app.log', url: 'https://x/app.log', isImage: false, localPath: '/tmp/app.log' },
      { name: 'broken.png', url: 'https://x/broken.png', isImage: true },
    ]);
    assert.deepEqual(mixed.failedNames, ['broken.png']);
    assert.equal(
      mixed.text,
      '帮我看下报错\n图片在: /tmp/err.png\n文件在: /tmp/app.log',
    );
  });

  it('detects image files and validates outbound file paths and limits', () => {
    assert.equal(isImageFile('pic.webp'), true);
    assert.equal(isImageFile('blob', 'image/png'), true);
    assert.equal(isImageFile('notes.md', 'text/markdown'), false);

    const dir = mkdtempSync(join(tmpdir(), 'cd-out-'));
    try {
      const f = join(dir, 'chart.png');
      writeFileSync(f, Buffer.from('png'));
      const ok = validateOutboundFiles([f]);
      assert.equal(ok.ok, true);
      if (ok.ok) assert.equal(ok.files[0]?.name, 'chart.png');

      const missing = validateOutboundFiles([join(dir, 'nope.png')]);
      assert.equal(missing.ok, false);

      const tooMany = validateOutboundFiles(Array.from({ length: 11 }, () => f));
      assert.equal(tooMany.ok, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
