/* Sankey Studio — d3 Sankey rendering, keyboard focus and tooltips */
import { PALETTES, ALIGNMENTS } from './config.js';
import { parseInput, fmt, formatProblems, totalValue } from './parse.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

export class SankeyRenderer {
  constructor({ svgEl, scrollEl, tipEl, emptyEl, errEl, t, getLang, onStats, onAnnounce }) {
    this.svgEl = svgEl;
    this.scrollEl = scrollEl;
    this.tipEl = tipEl;
    this.emptyEl = emptyEl;
    this.errEl = errEl;
    this.t = t;
    this.getLang = getLang;
    this.onStats = onStats;
    this.onAnnounce = onAnnounce;
    this.state = null;
  }

  render(text, controls) {
    const { svgEl, scrollEl, tipEl, emptyEl, errEl, t, getLang } = this;
    const d3 = globalThis.d3;

    if (!d3 || !d3.sankey) {
      errEl.textContent = t('errLib');
      errEl.classList.add('on');
      this.clearSvg();
      emptyEl.classList.remove('hidden');
      this.state = null;
      return { nodes: 0, links: 0, total: 0, problems: [] };
    }

    const stageWidth = scrollEl.clientWidth || 760;
    const width = Math.max(560, Math.min(1400, Math.max(280, stageWidth - 28)));
    const sideMargin = width < 600 ? 104 : Math.min(126, Math.round(width * 0.16));
    const height = Math.max(260, Math.min(1200, Number(controls.height) || 460));
    svgEl.setAttribute('width', width);
    svgEl.setAttribute('height', height);
    svgEl.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svgEl.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:xlink', 'http://www.w3.org/1999/xlink');

    const parsed = parseInput(text);
    const { nodes, links, problems } = parsed;
    const lang = getLang();
    const total = totalValue(links);

    errEl.textContent = problems.length ? formatProblems(problems, t) : '';
    errEl.classList.toggle('on', problems.length > 0);

    const previousFocus = this.state && this.state.focus;
    tipEl.classList.remove('on');
    this.clearSvg();
    emptyEl.classList.toggle('hidden', links.length > 0);

    const stats = { nodes: nodes.length, links: links.length, total };
    if (this.onStats) this.onStats(stats);
    svgEl.setAttribute('aria-label', t('chartAria', { nodes: nodes.length, links: links.length }));

    if (!links.length) {
      this.state = null;
      return { ...stats, problems };
    }

    const svg = d3.select(svgEl);
    const nameIndex = new Map(nodes.map((node, index) => [node.name, index]));
    const data = {
      nodes: nodes.map((node) => ({ name: node.name })),
      links: links.map((link) => ({
        source: nameIndex.get(link.source),
        target: nameIndex.get(link.target),
        value: link.value
      }))
    };
    const alignKey = ALIGNMENTS[controls.align] || 'justify';
    const alignMap = {
      justify: d3.sankeyJustify,
      left: d3.sankeyLeft,
      right: d3.sankeyRight,
      center: d3.sankeyCenter
    };
    d3.sankey()
      .nodeWidth(controls.nodeWidth)
      .nodePadding(controls.nodePadding)
      .nodeAlign(alignMap[alignKey])
      .extent([[4 + sideMargin, 24], [width - 4 - sideMargin, height - 26]])(data);

    const palette = PALETTES[controls.scheme] || null;
    const colorOf = (name, index) => (palette ? palette[index % palette.length] : controls.nodeColor);
    const linkColor = (sourceIndex) => (palette ? palette[sourceIndex % palette.length] : controls.linkColor);

    // links
    const gLinks = svg.append('g').attr('class', 'sk-links');
    const paths = gLinks.selectAll('path').data(data.links).enter().append('path')
      .attr('d', d3.sankeyLinkHorizontal())
      .attr('class', 'link flink')
      .attr('fill', 'none')
      .attr('stroke', (d) => linkColor(d.source.index))
      .attr('stroke-width', (d) => Math.max(1, d.width))
      .attr('stroke-opacity', 0.55)
      .attr('stroke-linecap', 'round')
      .attr('id', (d, index) => 'sk-link-' + index);
    paths.attr('stroke-dasharray', '4 6').attr('pathLength', 100);

    // nodes
    const gNodes = svg.append('g').attr('class', 'sk-nodes');
    const nodeEls = gNodes.selectAll('g').data(data.nodes).enter().append('g')
      .attr('class', 'node')
      .attr('transform', (d) => 'translate(' + d.x0 + ',' + d.y0 + ')')
      .attr('tabindex', 0)
      .attr('role', controls.focus ? 'button' : 'img')
      .attr('aria-label', (d) => {
        const inValue = d3.sum(d.targetLinks || [], (link) => link.value);
        const outValue = d3.sum(d.sourceLinks || [], (link) => link.value);
        const parts = [d.name, fmt(d.value, lang)];
        if (inValue) parts.push(t('tipIn') + ' ' + fmt(inValue, lang));
        if (outValue) parts.push(t('tipOut') + ' ' + fmt(outValue, lang));
        return parts.join(' · ');
      });
    if (controls.focus) nodeEls.attr('aria-pressed', 'false');

    nodeEls.append('rect')
      .attr('width', (d) => Math.max(1, d.x1 - d.x0))
      .attr('height', (d) => Math.max(1, d.y1 - d.y0))
      .attr('rx', 4)
      .attr('fill', (d) => colorOf(d.name, d.index))
      .attr('stroke', (d) => {
        try { return d3.color(colorOf(d.name, d.index)).darker(1.2).formatHex(); } catch (error) { return '#000'; }
      })
      .attr('stroke-width', 1);

    const labelPlacement = (d) => {
      const noIn = !d.targetLinks || d.targetLinks.length === 0;
      const noOut = !d.sourceLinks || d.sourceLinks.length === 0;
      const middle = (d.y1 - d.y0) / 2;
      if (noIn && !noOut) return { x: -9, y: middle, anchor: 'end', dy: '.32em' };
      if (noOut && !noIn) return { x: (d.x1 - d.x0) + 9, y: middle, anchor: 'start', dy: '.32em' };
      return { x: (d.x1 - d.x0) / 2, y: -9, anchor: 'middle', dy: '.3em' };
    };
    nodeEls.append('text')
      .attr('x', (d) => labelPlacement(d).x)
      .attr('y', (d) => labelPlacement(d).y)
      .attr('text-anchor', (d) => labelPlacement(d).anchor)
      .attr('dy', (d) => labelPlacement(d).dy)
      .attr('fill', '#f5f8ff')
      .attr('font-size', width < 640 ? 11 : 12)
      .attr('font-family', FONT)
      .attr('font-weight', 700)
      .attr('paint-order', 'stroke')
      .attr('stroke', 'rgba(3,7,20,.72)')
      .attr('stroke-width', 3)
      .attr('stroke-linejoin', 'round')
      .text((d) => d.name);

    // node values
    if (controls.showValues) {
      const gValues = svg.append('g').attr('class', 'sk-node-values');
      const valueGroups = gValues.selectAll('g.vnode').data(data.nodes).enter().append('g')
        .attr('class', 'vnode')
        .attr('transform', (d) => 'translate(' + d.x0 + ',' + d.y1 + ')');
      valueGroups.append('text')
        .attr('class', 'vlab')
        .attr('x', (d) => (d.x1 - d.x0) / 2)
        .attr('y', 9)
        .attr('font-family', MONO)
        .attr('font-weight', 700)
        .attr('fill', '#f5f8ff')
        .text((d) => fmt(d.value, lang));
      valueGroups.each(function (d) {
        const label = this.querySelector('.vlab');
        let box = { width: 34, height: 11 };
        try {
          const measured = label.getBBox();
          if (measured && measured.width) box = measured;
        } catch (error) { /* non-rendered SVG */ }
        d3.select(this).insert('rect', '.vlab')
          .attr('class', 'vbg')
          .attr('x', (d.x1 - d.x0) / 2 - box.width / 2 - 5)
          .attr('y', 2)
          .attr('width', box.width + 10)
          .attr('height', box.height + 4)
          .attr('rx', 5)
          .attr('fill', 'rgba(3,7,20,.78)');
      });
    }

    // link values
    if (controls.showLinks) {
      const gLinkValues = svg.append('g').attr('class', 'sk-link-values');
      paths.each(function (d, index) {
        let ok = true;
        let length = 0;
        try {
          length = this.getTotalLength();
          ok = length > 46 && d.width > 3;
        } catch (error) {
          ok = d.value >= 4;
        }
        if (!ok) return;
        gLinkValues.append('text')
          .attr('class', 'lv')
          .attr('font-size', width < 560 ? 9 : 10)
          .attr('font-family', MONO)
          .attr('font-weight', 800)
          .attr('fill', '#fff')
          .attr('stroke', 'rgba(3,7,20,.85)')
          .attr('stroke-width', 3)
          .attr('paint-order', 'stroke')
          .attr('text-anchor', 'middle')
          .append('textPath')
          .attr('href', '#sk-link-' + index)
          .attr('xlink:href', '#sk-link-' + index)
          .attr('startOffset', '50%')
          .text(fmt(d.value, lang));
      });
    }

    this.state = { data, paths, nodeEls, focus: null };

    const hideTip = () => tipEl.classList.remove('on');
    const showTip = (html, x, y) => {
      tipEl.innerHTML = html;
      tipEl.classList.add('on');
      const rect = tipEl.getBoundingClientRect();
      const margin = 12;
      const left = Math.max(margin, Math.min(x + 12, window.innerWidth - rect.width - margin));
      const top = Math.max(margin, Math.min(y + 12, window.innerHeight - rect.height - margin));
      tipEl.style.left = left + 'px';
      tipEl.style.top = top + 'px';
    };
    const nodeTip = (d) => {
      const inValue = d3.sum(d.targetLinks || [], (link) => link.value);
      const outValue = d3.sum(d.sourceLinks || [], (link) => link.value);
      let html = '<b>' + esc(d.name) + '</b>\nΣ ' + esc(fmt(d.value, lang));
      if (inValue) html += '\n' + t('tipIn') + ' ' + esc(fmt(inValue, lang));
      if (outValue) html += '\n' + t('tipOut') + ' ' + esc(fmt(outValue, lang));
      return html;
    };
    const linkTip = (d) => {
      const source = data.nodes[d.source.index];
      const target = data.nodes[d.target.index];
      return '<b>' + esc(source.name) + ' → ' + esc(target.name) + '</b>\n' + esc(fmt(d.value, lang));
    };

    paths
      .on('pointerenter', function (event, d) { showTip(linkTip(d), event.clientX, event.clientY); })
      .on('pointermove', function (event, d) { showTip(linkTip(d), event.clientX, event.clientY); })
      .on('pointerleave', hideTip);

    nodeEls
      .on('pointerenter', function (event, d) { showTip(nodeTip(d), event.clientX, event.clientY); })
      .on('pointermove', function (event, d) {
        if (event.pointerType !== 'touch') showTip(nodeTip(d), event.clientX, event.clientY);
      })
      .on('pointerleave', function () {
        if (document.activeElement !== this) hideTip();
      })
      .on('focus', function (event, d) {
        const rect = this.getBoundingClientRect();
        showTip(nodeTip(d), rect.left + rect.width / 2, rect.bottom);
      })
      .on('blur', hideTip)
      .on('keydown', (event, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (controls.focus) this.toggleFocus(d.name);
        } else if (event.key === 'Escape') {
          this.clearFocus();
          hideTip();
        }
      })
      .on('click', (event, d) => {
        if (!controls.focus) return;
        event.preventDefault();
        event.stopPropagation();
        hideTip();
        this.toggleFocus(d.name);
      });

    svg.on('click', (event) => {
      const target = event && event.target;
      if (target && target.closest && target.closest('.node,.link')) return;
      this.clearFocus();
      hideTip();
    });

    if (controls.focus && previousFocus && data.nodes.some((node) => node.name === previousFocus)) {
      this.applyFocus(previousFocus);
    }

    return { ...stats, problems };
  }

  clearSvg() {
    const d3 = globalThis.d3;
    if (d3) d3.select(this.svgEl).selectAll('*').remove();
    else this.svgEl.textContent = '';
  }

  applyFocus(name) {
    if (!this.state) return;
    const data = this.state.data;
    this.state.nodeEls.classed('dim', (d) => d.name !== name);
    this.state.paths.classed('dim', (d) => {
      const source = data.nodes[d.source.index].name;
      const target = data.nodes[d.target.index].name;
      return source !== name && target !== name;
    });
    this.state.nodeEls.attr('aria-pressed', (d) => String(d.name === name));
    this.state.focus = name;
  }

  clearFocus(announce = true) {
    if (!this.state) return;
    const had = this.state.focus;
    this.state.nodeEls.classed('dim', false);
    this.state.paths.classed('dim', false);
    this.state.nodeEls.attr('aria-pressed', 'false');
    this.state.focus = null;
    if (had && announce && this.onAnnounce) this.onAnnounce(this.t('focusCleared'));
  }

  toggleFocus(name) {
    if (!this.state) return;
    if (this.state.focus === name) {
      this.clearFocus();
      return;
    }
    this.applyFocus(name);
    if (this.onAnnounce) this.onAnnounce(this.t('focusIsolated', { name }));
  }
}
