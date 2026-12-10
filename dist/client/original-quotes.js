function installOriginalQuoteDownload({ button, status, smartLink, securityLink }) {
  const apartmentIds = new Set(['39', '40-5', '41-5', '59', '64-5', '87']);
  const proposals = [
    { link: smartLink, suffix: 'smart-home', title: 'Керування розумним будинком' },
    { link: securityLink, suffix: 'electric-security', title: 'Електрика та безпека' }
  ];
  let apartment = null;
  let downloadRequest = null;

  function sourceFiles(id) {
    const name = `Євромісто ${id.replace('-', ',')} м²`;
    return proposals.map(({ link, suffix, title }) => ({
      link,
      url: `proposals/${id}-${suffix}.pdf`,
      name: `${name} — ${title}.pdf`
    }));
  }

  function setDownloadState(state, message = '') {
    if (state === 'pending') {
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('aria-busy', 'true');
    } else {
      button.removeAttribute('aria-disabled');
      button.removeAttribute('aria-busy');
    }
    if (state) status.dataset.state = state;
    else delete status.dataset.state;
    status.textContent = message;
  }

  function update(apartmentId) {
    const id = String(apartmentId ?? '');
    const nextApartment = apartmentIds.has(id) ? id : null;
    button.disabled = !nextApartment;
    if (nextApartment === apartment) return;
    apartment = nextApartment;
    downloadRequest?.abort();
    downloadRequest = null;
    setDownloadState(null);

    if (!apartment) {
      proposals.forEach(({ link }) => {
        link.removeAttribute('href');
        link.removeAttribute('download');
      });
      return;
    }

    sourceFiles(apartment).forEach(({ link, url, name }) => {
      link.href = url;
      link.download = name;
    });
  }

  function crc32Table() {
    return Uint32Array.from({ length: 256 }, (_, index) => {
      let crc = index;
      for (let bit = 0; bit < 8; bit++) {
        crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
      }
      return crc;
    });
  }

  function buildArchive(files) {
    const encoder = new TextEncoder();
    const table = crc32Table();
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >>> 1);
    const year = Math.min(2107, Math.max(1980, now.getFullYear()));
    const date = ((year - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const fileParts = [];
    const directoryParts = [];
    let directoryOffset = 0;
    let directoryLength = 0;

    function fileHeader(size, signature, start, filename, bytes, crc) {
      const header = new Uint8Array(size + filename.length);
      const view = new DataView(header.buffer);
      view.setUint32(0, signature, true);
      view.setUint16(start, 20, true); // ZIP version needed, 2.0
      view.setUint16(start + 2, 0x0800, true); // UTF-8 filenames
      // Compression method 0 stores the source bytes unchanged.
      view.setUint16(start + 6, time, true);
      view.setUint16(start + 8, date, true);
      view.setUint32(start + 10, crc, true);
      view.setUint32(start + 14, bytes.length, true);
      view.setUint32(start + 18, bytes.length, true);
      view.setUint16(start + 22, filename.length, true);
      header.set(filename, size);
      return header;
    }

    for (const { name, bytes } of files) {
      const filename = encoder.encode(name);
      let crc = 0xffffffff;
      for (const byte of bytes) crc = (crc >>> 8) ^ table[(crc ^ byte) & 0xff];
      crc ^= 0xffffffff;

      const local = fileHeader(30, 0x04034b50, 4, filename, bytes, crc);
      const central = fileHeader(46, 0x02014b50, 6, filename, bytes, crc);
      const directoryEntry = new DataView(central.buffer);
      directoryEntry.setUint16(4, 20, true); // ZIP version made by, 2.0
      directoryEntry.setUint32(42, directoryOffset, true);
      fileParts.push(local, bytes);
      directoryParts.push(central);
      directoryOffset += local.length + bytes.length;
      directoryLength += central.length;
    }

    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, directoryLength, true);
    end.setUint32(16, directoryOffset, true);
    return new Blob([...fileParts, ...directoryParts, end.buffer], { type: 'application/zip' });
  }

  async function readProposal({ url, name }, signal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Proposal download failed');
    const bytes = new Uint8Array(await response.arrayBuffer());
    const header = new TextDecoder().decode(bytes.subarray(0, 5));
    if (header !== '%PDF-') throw new Error('Proposal response is not a PDF');
    return { name, bytes };
  }

  function saveArchive(archive, filename) {
    const anchor = document.createElement('a');
    const objectUrl = URL.createObjectURL(archive);
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.hidden = true;
    try {
      document.body.append(anchor);
      anchor.click();
    } finally {
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    }
  }

  button.disabled = true;
  button.addEventListener('click', async () => {
    if (!apartment || downloadRequest) return;
    const id = apartment;
    const request = new AbortController();
    downloadRequest = request;
    setDownloadState('pending', 'Готуємо ZIP із двома PDF…');
    try {
      let received = 0;
      const files = await Promise.all(sourceFiles(id).map(async (file) => {
        const proposal = await readProposal(file, request.signal);
        received++;
        if (received === 1 && downloadRequest === request) {
          status.textContent = 'Отримано 1 із 2 PDF. Готуємо ZIP…';
        }
        return proposal;
      }));
      if (downloadRequest !== request) return;
      saveArchive(buildArchive(files), `Євромісто ${id.replace('-', ',')} м² — Оригінальні пропозиції.zip`);
      setDownloadState('ready', 'Архів із двома оригінальними PDF готовий.');
    } catch {
      request.abort();
      if (downloadRequest !== request) return;
      setDownloadState('error', 'Не вдалося зібрати ZIP. Спробуйте ще раз або завантажте PDF окремо.');
    } finally {
      if (downloadRequest === request) downloadRequest = null;
    }
  });

  return { update };
}
