/* Sankey Studio — SVG clone and PNG/JPEG/SVG export */

export function buildSvgClone(svgEl) {
  const clone = svgEl.cloneNode(true);
  clone.classList.add('export');
  clone.removeAttribute('id');
  clone.removeAttribute('role');
  clone.removeAttribute('aria-label');
  clone.removeAttribute('tabindex');
  clone.querySelectorAll('.dim').forEach((el) => el.classList.remove('dim'));
  clone.querySelectorAll('[tabindex]').forEach((el) => el.removeAttribute('tabindex'));
  clone.querySelectorAll('.node').forEach((el) => {
    el.removeAttribute('role');
    el.removeAttribute('aria-label');
    el.removeAttribute('aria-pressed');
  });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:xlink', 'http://www.w3.org/1999/xlink');
  const width = parseInt(clone.getAttribute('width') || '800', 10);
  const height = parseInt(clone.getAttribute('height') || '400', 10);
  clone.setAttribute('width', width);
  clone.setAttribute('height', height);
  return { str: new XMLSerializer().serializeToString(clone), width, height };
}

export function rasterize(svgEl, type, background = '#070b1c') {
  return new Promise((resolve, reject) => {
    const { str, width, height } = buildSvgClone(svgEl);
    const image = new Image();
    image.onload = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(2, Math.round(width * dpr));
      canvas.height = Math.max(2, Math.round(height * dpr));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = background || '#070b1c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const mime = type === 'jpg' ? 'image/jpeg' : 'image/png';
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas export failed'));
      }, mime, 0.92);
    };
    image.onerror = () => reject(new Error('SVG image failed'));
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  });
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
