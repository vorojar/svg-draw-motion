/**
 * SVG Parser - 解析 SVG 并提取可绘制路径
 */
const SVGParser = {
  /**
   * 解析 SVG 字符串，返回结构化数据
   * @param {string} svgString - SVG 源码
   * @returns {{ svgElement: SVGElement, strokes: Array, fills: Array }}
   */
  parse(svgString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, 'image/svg+xml');
    const svg = doc.querySelector('svg');

    if (!svg) throw new Error('无效的 SVG 文件');

    // 克隆 SVG 到当前文档（确保 getTotalLength 等方法可用）
    const svgClone = document.importNode(svg, true);

    const strokes = [];
    const fills = [];

    // 收集所有可绘制元素
    const elements = svgClone.querySelectorAll('path, line, circle, rect, ellipse, polygon, polyline');

    // 一次性挂载到 DOM，计算所有路径长度
    svgClone.style.position = 'absolute';
    svgClone.style.left = '-9999px';
    document.body.appendChild(svgClone);

    elements.forEach((el, index) => {
      // 转换非 path 元素为 path
      const pathEl = this._ensurePath(el, svgClone);
      if (!pathEl) return;

      // _ensurePath 可能替换了 el，需要用 pathEl 获取属性
      const computedStroke = pathEl.getAttribute('stroke');
      const computedFill = pathEl.getAttribute('fill');
      const hasStroke = computedStroke && computedStroke !== 'none';
      const hasFill = computedFill && computedFill !== 'none';

      let length = 0;
      try {
        length = pathEl.getTotalLength();
      } catch (e) {
        length = 100; // fallback
      }

      if (length < 1) return; // 跳过零长度路径

      const item = {
        element: pathEl,
        originalElement: el,
        length,
        index,
        originalStroke: computedStroke || '#2c2c2c',
        originalStrokeWidth: el.getAttribute('stroke-width') || '2',
        originalFill: computedFill || 'none',
        originalOpacity: el.getAttribute('opacity') || '1',
      };

      if (hasFill && !hasStroke) {
        // 纯填充元素 → 后置填充
        fills.push(item);
      } else {
        // 有 stroke 的元素 → 绘制动画
        strokes.push(item);
      }
    });

    document.body.removeChild(svgClone);
    svgClone.style.position = '';
    svgClone.style.left = '';

    return { svgElement: svgClone, strokes, fills };
  },

  /**
   * 将非 path 元素转换为等效 path
   */
  _ensurePath(el, svgRoot) {
    if (el.tagName === 'path') return el;

    const ns = 'http://www.w3.org/2000/svg';
    let d = '';

    switch (el.tagName) {
      case 'line': {
        const x1 = +el.getAttribute('x1'), y1 = +el.getAttribute('y1');
        const x2 = +el.getAttribute('x2'), y2 = +el.getAttribute('y2');
        d = `M${x1},${y1} L${x2},${y2}`;
        break;
      }
      case 'rect': {
        const x = +el.getAttribute('x') || 0, y = +el.getAttribute('y') || 0;
        const w = +el.getAttribute('width'), h = +el.getAttribute('height');
        const rx = +el.getAttribute('rx') || 0, ry = +el.getAttribute('ry') || 0;
        if (rx || ry) {
          const r = rx || ry;
          d = `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
        } else {
          d = `M${x},${y} H${x + w} V${y + h} H${x} Z`;
        }
        break;
      }
      case 'circle': {
        const cx = +el.getAttribute('cx'), cy = +el.getAttribute('cy');
        const r = +el.getAttribute('r');
        d = `M${cx - r},${cy} A${r},${r} 0 1,0 ${cx + r},${cy} A${r},${r} 0 1,0 ${cx - r},${cy} Z`;
        break;
      }
      case 'ellipse': {
        const cx = +el.getAttribute('cx'), cy = +el.getAttribute('cy');
        const rx = +el.getAttribute('rx'), ry = +el.getAttribute('ry');
        d = `M${cx - rx},${cy} A${rx},${ry} 0 1,0 ${cx + rx},${cy} A${rx},${ry} 0 1,0 ${cx - rx},${cy} Z`;
        break;
      }
      case 'polygon':
      case 'polyline': {
        const points = el.getAttribute('points').trim().split(/[\s,]+/);
        for (let i = 0; i < points.length; i += 2) {
          d += (i === 0 ? 'M' : 'L') + points[i] + ',' + points[i + 1] + ' ';
        }
        if (el.tagName === 'polygon') d += 'Z';
        break;
      }
      default:
        return null;
    }

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);

    // 复制样式属性
    ['stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
     'fill', 'opacity', 'stroke-opacity', 'fill-opacity'].forEach(attr => {
      const val = el.getAttribute(attr);
      if (val) path.setAttribute(attr, val);
    });

    // 替换原元素
    el.parentNode.replaceChild(path, el);
    return path;
  }
};
