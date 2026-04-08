/**
 * DrawEffects - 手绘效果引擎
 *
 * 提供 20 种绘制效果，分为两大类：
 * - 手绘效果（Stroke）：控制路径的绘制方式
 * - Fill 动画：控制填充区域的显现方式
 */
const DrawEffects = {

  // ==================== 效果注册表 ====================
  EFFECTS: {
    // ---- 手绘效果 ----
    basic:        { name: '基础手绘',   category: 'stroke', desc: '标准逐段绘制' },
    hookEnd:      { name: '回锋收笔',   category: 'stroke', desc: '末端减速并微回弹' },
    cornerSlow:   { name: '转折减速',   category: 'stroke', desc: '拐角处自动减速' },
    multiPass:    { name: '多次描绘',   category: 'stroke', desc: '从浅细到深粗多遍绘制' },
    partialRedraw:{ name: '局部补线',   category: 'stroke', desc: '完成后随机补描部分线段' },
    multiStroke:  { name: '多笔拼线',   category: 'stroke', desc: '路径分段随机绘制' },
    eraserCorrect:{ name: '橡皮擦修正', category: 'stroke', desc: '先画草稿再修正' },
    spotlight:    { name: '聚光手绘',   category: 'stroke', desc: '聚光灯跟随笔尖' },
    pencilDraft:  { name: '铅笔起稿',   category: 'stroke', desc: '浅灰草稿后正式描线' },
    chalk:        { name: '粉笔手绘',   category: 'stroke', desc: '粉笔纹理质感' },
    // ---- Fill 动画 ----
    drawFill:     { name: '手绘+填充', category: 'fill', desc: '描边后扫过式填充' },
    markerFill:   { name: '记号笔涂色', category: 'fill', desc: '粗笔触涂色效果' },
    wipeReveal:   { name: '擦写显现',   category: 'fill', desc: '从左到右擦除式显现' },
    stampReveal:  { name: '盖章显现',   category: 'fill', desc: '盖章弹跳效果' },
    stickerPaste: { name: '贴纸拼贴',   category: 'fill', desc: '逐个弹入效果' },
    highlight:    { name: '荧光标注',   category: 'fill', desc: '荧光笔扫过标注' },
    blueprint:    { name: '蓝图显影',   category: 'fill', desc: '蓝图风格渐变显影' },
    comicPop:     { name: '漫画跳入',   category: 'fill', desc: '漫画风格弹出' },
    peelReveal:   { name: '揭纸显现',   category: 'fill', desc: '翻转揭开效果' },
    waterRipple:  { name: '水波浮现',   category: 'fill', desc: '水波纹渐显' },
  },

  // ==================== 辅助工具 ====================

  /**
   * 缓动函数集合
   */
  easing: {
    easeInOut: function(t) { return t < 0.5 ? 2*t*t : -1+(4-2*t)*t; },
    easeOut:   function(t) { return t*(2-t); },
    easeIn:    function(t) { return t*t; },
    bounce:    function(t) {
      if (t < 1/2.75) return 7.5625*t*t;
      if (t < 2/2.75) return 7.5625*(t-=1.5/2.75)*t+0.75;
      if (t < 2.5/2.75) return 7.5625*(t-=2.25/2.75)*t+0.9375;
      return 7.5625*(t-=2.625/2.75)*t+0.984375;
    },
    elastic: function(t) {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10*t) * Math.sin((t-0.1)*5*Math.PI) + 1;
    },
  },

  /**
   * 为 SVG 注入滤镜定义（如果尚未注入）
   */
  ensureFilters: function(svgElement) {
    if (svgElement._filtersInjected) return;
    svgElement._filtersInjected = true;

    var ns = 'http://www.w3.org/2000/svg';
    var defs = svgElement.querySelector('defs') || svgElement.insertBefore(
      document.createElementNS(ns, 'defs'), svgElement.firstChild
    );

    // 粉笔纹理滤镜
    var chalkFilter = document.createElementNS(ns, 'filter');
    chalkFilter.setAttribute('id', 'chalk-texture');
    chalkFilter.setAttribute('x', '-10%');
    chalkFilter.setAttribute('y', '-10%');
    chalkFilter.setAttribute('width', '120%');
    chalkFilter.setAttribute('height', '120%');
    chalkFilter.innerHTML =
      '<feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" result="noise"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="noise" scale="2.5" xChannelSelector="R" yChannelSelector="G"/>';
    defs.appendChild(chalkFilter);

    // 铅笔草稿滤镜（细微抖动）
    var pencilFilter = document.createElementNS(ns, 'filter');
    pencilFilter.setAttribute('id', 'pencil-sketch');
    pencilFilter.setAttribute('x', '-5%');
    pencilFilter.setAttribute('y', '-5%');
    pencilFilter.setAttribute('width', '110%');
    pencilFilter.setAttribute('height', '110%');
    pencilFilter.innerHTML =
      '<feTurbulence type="turbulence" baseFrequency="0.04" numOctaves="4" result="noise"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="noise" scale="1.5" xChannelSelector="R" yChannelSelector="G"/>';
    defs.appendChild(pencilFilter);

    // 水波纹滤镜
    var waterFilter = document.createElementNS(ns, 'filter');
    waterFilter.setAttribute('id', 'water-ripple');
    waterFilter.setAttribute('x', '-10%');
    waterFilter.setAttribute('y', '-10%');
    waterFilter.setAttribute('width', '120%');
    waterFilter.setAttribute('height', '120%');
    waterFilter.innerHTML =
      '<feTurbulence id="water-turb" type="turbulence" baseFrequency="0.02" numOctaves="3" result="noise"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="noise" scale="15" xChannelSelector="R" yChannelSelector="G"/>';
    defs.appendChild(waterFilter);

    // 聚光灯遮罩
    var spotMask = document.createElementNS(ns, 'mask');
    spotMask.setAttribute('id', 'spotlight-mask');
    spotMask.innerHTML =
      '<rect width="100%" height="100%" fill="black"/>' +
      '<circle id="spotlight-circle" cx="0" cy="0" r="60" fill="white" filter="url(#spotlight-blur)"/>';
    defs.appendChild(spotMask);

    var spotBlur = document.createElementNS(ns, 'filter');
    spotBlur.setAttribute('id', 'spotlight-blur');
    spotBlur.innerHTML = '<feGaussianBlur stdDeviation="20"/>';
    defs.appendChild(spotBlur);

    // 蓝图滤镜
    var blueprintFilter = document.createElementNS(ns, 'filter');
    blueprintFilter.setAttribute('id', 'blueprint-filter');
    blueprintFilter.innerHTML =
      '<feColorMatrix type="matrix" values="0.1 0.1 0.1 0 0  0.2 0.3 0.8 0 0  0.3 0.4 1 0 0  0 0 0 1 0"/>';
    defs.appendChild(blueprintFilter);
  },

  // ==================== 手绘效果实现 ====================

  /**
   * 基础手绘 - 标准 dashoffset 逐段绘制（默认行为）
   */
  applyBasic: function(ctx, strokeProgress) {
    var drawnWeight = strokeProgress * ctx.weightedTotal;
    var accumulated = 0;
    var result = { lastPath: null, lastRatio: 0 };

    ctx.strokes.forEach(function(s, i) {
      var w = ctx.weights[i];
      var pathStart = accumulated + w.delay;
      var pathEnd = pathStart + w.draw;

      if (drawnWeight >= pathEnd + w.pause) {
        s.element.style.strokeDashoffset = 0;
      } else if (drawnWeight > pathStart && drawnWeight <= pathEnd) {
        var pathProgress = (drawnWeight - pathStart) / w.draw;
        s.element.style.strokeDashoffset = s.length * (1 - pathProgress);
        result.lastPath = s;
        result.lastRatio = pathProgress;
      } else {
        s.element.style.strokeDashoffset = s.length;
      }
      accumulated += w.total;
    });

    return result;
  },

  /**
   * 回锋收笔 - 末端减速 + 微回弹
   */
  applyHookEnd: function(ctx, strokeProgress) {
    var drawnWeight = strokeProgress * ctx.weightedTotal;
    var accumulated = 0;
    var result = { lastPath: null, lastRatio: 0 };

    ctx.strokes.forEach(function(s, i) {
      var w = ctx.weights[i];
      var pathStart = accumulated + w.delay;
      var pathEnd = pathStart + w.draw;

      if (drawnWeight >= pathEnd + w.pause) {
        s.element.style.strokeDashoffset = 0;
      } else if (drawnWeight > pathStart && drawnWeight <= pathEnd) {
        var rawProgress = (drawnWeight - pathStart) / w.draw;
        // 末端 20% 减速 + 微回弹
        var pathProgress;
        if (rawProgress > 0.8) {
          var tail = (rawProgress - 0.8) / 0.2;
          // 弹性减速：先超过终点，再弹回
          pathProgress = 0.8 + 0.2 * (1 - Math.pow(1 - tail, 3) + Math.sin(tail * Math.PI) * 0.03);
        } else {
          pathProgress = rawProgress;
        }
        s.element.style.strokeDashoffset = s.length * (1 - Math.min(1, pathProgress));
        result.lastPath = s;
        result.lastRatio = Math.min(1, pathProgress);
      } else {
        s.element.style.strokeDashoffset = s.length;
      }
      accumulated += w.total;
    });

    return result;
  },

  /**
   * 转折减速 - 路径拐角处自动减速
   */
  applyCornerSlow: function(ctx, strokeProgress) {
    var drawnWeight = strokeProgress * ctx.weightedTotal;
    var accumulated = 0;
    var result = { lastPath: null, lastRatio: 0 };

    ctx.strokes.forEach(function(s, i) {
      var w = ctx.weights[i];
      var pathStart = accumulated + w.delay;
      var pathEnd = pathStart + w.draw;

      if (drawnWeight >= pathEnd + w.pause) {
        s.element.style.strokeDashoffset = 0;
      } else if (drawnWeight > pathStart && drawnWeight <= pathEnd) {
        var rawProgress = (drawnWeight - pathStart) / w.draw;
        // 在曲率较高的位置减速：用正弦波模拟拐角减速
        var adjusted = rawProgress;
        var slowFactor = 1 - 0.3 * Math.abs(Math.sin(rawProgress * Math.PI * 4));
        adjusted = 0;
        var steps = 100;
        var dt = rawProgress / steps;
        for (var j = 0; j < steps; j++) {
          var t = j / steps;
          var localSlow = 1 - 0.3 * Math.abs(Math.sin(t * Math.PI * 4));
          adjusted += dt * localSlow;
        }
        // 归一化
        var fullIntegral = 0;
        for (var j = 0; j < steps; j++) {
          var t = j / steps;
          fullIntegral += (1/steps) * (1 - 0.3 * Math.abs(Math.sin(t * Math.PI * 4)));
        }
        adjusted = adjusted / fullIntegral * rawProgress;

        s.element.style.strokeDashoffset = s.length * (1 - adjusted);
        result.lastPath = s;
        result.lastRatio = adjusted;
      } else {
        s.element.style.strokeDashoffset = s.length;
      }
      accumulated += w.total;
    });

    return result;
  },

  /**
   * 多次描绘从浅细到深粗
   */
  applyMultiPass: function(ctx, strokeProgress) {
    var passes = 3; // 三遍绘制
    var passRatio = 1 / passes;
    var currentPass = Math.floor(strokeProgress * passes);
    var passProgress = (strokeProgress * passes) - currentPass;
    if (currentPass >= passes) { currentPass = passes - 1; passProgress = 1; }

    var result = { lastPath: null, lastRatio: 0 };

    ctx.strokes.forEach(function(s, i) {
      // 每一遍都完整绘制路径
      if (currentPass > 0 || passProgress > 0) {
        var drawnInThisPass = currentPass > 0 ? 1 : passProgress;
        if (currentPass >= 1) drawnInThisPass = currentPass >= 2 ? 1 : (currentPass === 1 ? passProgress : 0);

        // 已完成的遍数：全部显示
        var totalDrawn;
        if (currentPass >= passes - 1) {
          totalDrawn = passProgress;
        } else {
          totalDrawn = passProgress;
        }

        // 实际 dashoffset
        s.element.style.strokeDashoffset = s.length * (1 - totalDrawn);

        // 逐遍加粗加深
        var opacity = 0.3 + 0.7 * (currentPass / (passes - 1));
        var widthMultiplier = 0.5 + 0.5 * (currentPass / (passes - 1));
        var origWidth = parseFloat(s.originalStrokeWidth) || 2;
        s.element.setAttribute('stroke-width', (origWidth * widthMultiplier).toFixed(1));
        s.element.setAttribute('stroke-opacity', opacity.toFixed(2));

        if (totalDrawn < 1) {
          result.lastPath = s;
          result.lastRatio = totalDrawn;
        }
      } else {
        s.element.style.strokeDashoffset = s.length;
        s.element.setAttribute('stroke-opacity', '0.3');
        var origWidth = parseFloat(s.originalStrokeWidth) || 2;
        s.element.setAttribute('stroke-width', (origWidth * 0.5).toFixed(1));
      }
    });

    return result;
  },

  /**
   * 局部补线 - 完成后随机补描部分线段
   */
  applyPartialRedraw: function(ctx, strokeProgress) {
    // 前 70% 正常绘制，后 30% 随机选取路径补描
    var mainPhase = 0.7;
    var result = { lastPath: null, lastRatio: 0 };

    if (strokeProgress <= mainPhase) {
      var adjusted = strokeProgress / mainPhase;
      result = DrawEffects.applyBasic(ctx, adjusted);
    } else {
      // 主绘制完成，显示全部
      ctx.strokes.forEach(function(s) {
        s.element.style.strokeDashoffset = 0;
      });
      // 补描阶段：选取部分路径重新绘制一小段
      var redrawProgress = (strokeProgress - mainPhase) / (1 - mainPhase);
      var redrawCount = Math.max(1, Math.floor(ctx.strokes.length * 0.3));
      // 用固定种子选取路径（基于路径数量，避免每帧变化）
      if (!ctx._redrawIndices) {
        ctx._redrawIndices = [];
        for (var i = 0; i < ctx.strokes.length; i++) {
          if ((i * 7 + 3) % 3 === 0) ctx._redrawIndices.push(i);
        }
        if (ctx._redrawIndices.length === 0 && ctx.strokes.length > 0) {
          ctx._redrawIndices.push(0);
        }
      }
      var indices = ctx._redrawIndices;
      var perPath = 1 / indices.length;

      indices.forEach(function(idx, j) {
        var s = ctx.strokes[idx];
        if (!s) return;
        var pathStart = j * perPath;
        var pathEnd = (j + 1) * perPath;
        if (redrawProgress >= pathEnd) {
          s.element.style.strokeDashoffset = 0;
        } else if (redrawProgress > pathStart) {
          var p = (redrawProgress - pathStart) / perPath;
          // 只重描 30% 长度（从随机起点开始）
          var segStart = ((idx * 13) % 7) / 10;
          var segLen = 0.3;
          var segEnd = Math.min(1, segStart + segLen);
          s.element.style.strokeDasharray = s.length;
          s.element.style.strokeDashoffset = s.length * (1 - (segStart + p * segLen));
          // 加粗补描笔画
          var origWidth = parseFloat(s.originalStrokeWidth) || 2;
          s.element.setAttribute('stroke-width', (origWidth * 1.2).toFixed(1));
          result.lastPath = s;
          result.lastRatio = segStart + p * segLen;
        }
      });
    }

    return result;
  },

  /**
   * 多笔拼成一条线 - 路径分段绘制
   */
  applyMultiStroke: function(ctx, strokeProgress) {
    var result = { lastPath: null, lastRatio: 0 };
    var segmentsPerPath = 3; // 每条路径分 3 段

    var totalSegments = ctx.strokes.length * segmentsPerPath;
    var currentSegIdx = strokeProgress * totalSegments;

    ctx.strokes.forEach(function(s, i) {
      var pathSegStart = i * segmentsPerPath;

      for (var seg = 0; seg < segmentsPerPath; seg++) {
        var globalSeg = pathSegStart + seg;
        var segFrac = 1 / segmentsPerPath;
        var segLocalStart = seg * segFrac;
        var segLocalEnd = (seg + 1) * segFrac;

        if (currentSegIdx >= globalSeg + 1) {
          // 此段已完成 — 不需要单独设置，最终 dashoffset=0 时自然覆盖
        } else if (currentSegIdx > globalSeg) {
          var segProgress = currentSegIdx - globalSeg;
          // 绘制这一段
          var drawStart = segLocalStart * s.length;
          var drawLen = segFrac * s.length * segProgress;
          // 使用多段 dasharray 来只绘制特定段
          // 简化处理：用 dashoffset 控制整体进度
          var totalDrawn = (segLocalStart + segFrac * segProgress);
          s.element.style.strokeDashoffset = s.length * (1 - totalDrawn);
          result.lastPath = s;
          result.lastRatio = totalDrawn;
        }
      }

      // 计算此路径整体完成度
      var pathProgress = Math.max(0, Math.min(1, (currentSegIdx - pathSegStart) / segmentsPerPath));
      if (pathProgress >= 1) {
        s.element.style.strokeDashoffset = 0;
      } else if (pathProgress <= 0) {
        s.element.style.strokeDashoffset = s.length;
      }
    });

    return result;
  },

  /**
   * 橡皮擦修正 - 先画草稿（偏移），再擦除，再画正确版本
   */
  applyEraserCorrect: function(ctx, strokeProgress) {
    // 阶段：0~0.4 画草稿（带偏移），0.4~0.6 擦除（淡出草稿），0.6~1.0 正式绘制
    var result = { lastPath: null, lastRatio: 0 };

    if (strokeProgress <= 0.4) {
      // 草稿阶段
      var draftProgress = strokeProgress / 0.4;
      ctx.strokes.forEach(function(s, i) {
        var w = ctx.weights[i];
        var pathFrac = (i + 1) / ctx.strokes.length;

        if (draftProgress >= pathFrac) {
          s.element.style.strokeDashoffset = 0;
        } else if (draftProgress > (i / ctx.strokes.length)) {
          var p = (draftProgress - i / ctx.strokes.length) * ctx.strokes.length;
          s.element.style.strokeDashoffset = s.length * (1 - p);
          result.lastPath = s;
          result.lastRatio = p;
        } else {
          s.element.style.strokeDashoffset = s.length;
        }

        // 草稿风格：浅色、偏移
        s.element.setAttribute('stroke-opacity', '0.4');
        s.element.setAttribute('stroke', '#999');
        s.element.style.transform = 'translate(2px, 1px)';
      });
    } else if (strokeProgress <= 0.6) {
      // 擦除阶段
      var eraseProgress = (strokeProgress - 0.4) / 0.2;
      ctx.strokes.forEach(function(s) {
        s.element.style.strokeDashoffset = 0;
        s.element.setAttribute('stroke-opacity', (0.4 * (1 - eraseProgress)).toFixed(2));
        s.element.style.transform = 'translate(2px, 1px)';
      });
    } else {
      // 正式绘制阶段
      var formalProgress = (strokeProgress - 0.6) / 0.4;
      ctx.strokes.forEach(function(s, i) {
        // 恢复原始样式
        s.element.setAttribute('stroke', s.originalStroke);
        s.element.setAttribute('stroke-opacity', '1');
        s.element.style.transform = '';

        var pathFrac = (i + 1) / ctx.strokes.length;
        if (formalProgress >= pathFrac) {
          s.element.style.strokeDashoffset = 0;
        } else if (formalProgress > (i / ctx.strokes.length)) {
          var p = (formalProgress - i / ctx.strokes.length) * ctx.strokes.length;
          s.element.style.strokeDashoffset = s.length * (1 - p);
          result.lastPath = s;
          result.lastRatio = p;
        } else {
          s.element.style.strokeDashoffset = s.length;
        }
      });
    }

    return result;
  },

  /**
   * 聚光手绘 - 聚光灯跟随笔尖，只照亮绘制区域
   */
  applySpotlight: function(ctx, strokeProgress) {
    DrawEffects.ensureFilters(ctx.svgElement);

    // 先正常绘制
    var result = DrawEffects.applyBasic(ctx, strokeProgress);

    // 应用聚光遮罩
    if (strokeProgress < 1) {
      var spotGroup = ctx.svgElement.querySelector('#spotlight-content');
      if (!spotGroup) {
        // 将所有内容包在一个 group 里，应用 mask
        var ns = 'http://www.w3.org/2000/svg';
        spotGroup = document.createElementNS(ns, 'g');
        spotGroup.setAttribute('id', 'spotlight-content');
        spotGroup.setAttribute('mask', 'url(#spotlight-mask)');
        // 移动所有子元素（除 defs）到 group 中
        var children = [];
        for (var i = 0; i < ctx.svgElement.childNodes.length; i++) {
          var child = ctx.svgElement.childNodes[i];
          if (child.tagName !== 'defs' && child.nodeType === 1) {
            children.push(child);
          }
        }
        children.forEach(function(c) { spotGroup.appendChild(c); });
        ctx.svgElement.appendChild(spotGroup);
      }

      // 更新聚光位置
      if (result.lastPath) {
        var point = result.lastPath.element.getPointAtLength(result.lastRatio * result.lastPath.length);
        var circle = ctx.svgElement.querySelector('#spotlight-circle');
        if (circle) {
          circle.setAttribute('cx', point.x);
          circle.setAttribute('cy', point.y);
          // 半径随进度增大
          var radius = 40 + strokeProgress * 80;
          circle.setAttribute('r', radius);
        }
      }
    } else {
      // 完成后移除遮罩
      var spotGroup = ctx.svgElement.querySelector('#spotlight-content');
      if (spotGroup) {
        spotGroup.removeAttribute('mask');
      }
    }

    return result;
  },

  /**
   * 铅笔起稿 - 浅灰细线先描一遍，再深色正式描一遍
   */
  applyPencilDraft: function(ctx, strokeProgress) {
    // 0~0.5 铅笔草稿，0.5~1.0 正式描线
    var result = { lastPath: null, lastRatio: 0 };

    if (strokeProgress <= 0.5) {
      var draftProgress = strokeProgress / 0.5;
      ctx.strokes.forEach(function(s, i) {
        var pathFrac = (i + 1) / ctx.strokes.length;
        if (draftProgress >= pathFrac) {
          s.element.style.strokeDashoffset = 0;
        } else if (draftProgress > (i / ctx.strokes.length)) {
          var p = (draftProgress - i / ctx.strokes.length) * ctx.strokes.length;
          s.element.style.strokeDashoffset = s.length * (1 - p);
          result.lastPath = s;
          result.lastRatio = p;
        } else {
          s.element.style.strokeDashoffset = s.length;
        }
        // 铅笔风格
        var origWidth = parseFloat(s.originalStrokeWidth) || 2;
        s.element.setAttribute('stroke-width', (origWidth * 0.5).toFixed(1));
        s.element.setAttribute('stroke', '#bbb');
        s.element.setAttribute('stroke-opacity', '0.6');
        s.element.setAttribute('filter', 'url(#pencil-sketch)');
      });
    } else {
      var formalProgress = (strokeProgress - 0.5) / 0.5;
      ctx.strokes.forEach(function(s, i) {
        // 草稿层保持显示
        var pathFrac = (i + 1) / ctx.strokes.length;

        // 正式描线
        if (formalProgress >= pathFrac) {
          s.element.style.strokeDashoffset = 0;
          s.element.setAttribute('stroke', s.originalStroke);
          s.element.setAttribute('stroke-width', s.originalStrokeWidth);
          s.element.setAttribute('stroke-opacity', '1');
          s.element.removeAttribute('filter');
        } else if (formalProgress > (i / ctx.strokes.length)) {
          var p = (formalProgress - i / ctx.strokes.length) * ctx.strokes.length;
          s.element.style.strokeDashoffset = s.length * (1 - p);
          // 正在描线的路径：逐渐变深
          s.element.setAttribute('stroke', s.originalStroke);
          s.element.setAttribute('stroke-width', s.originalStrokeWidth);
          s.element.setAttribute('stroke-opacity', (0.6 + 0.4 * p).toFixed(2));
          s.element.removeAttribute('filter');
          result.lastPath = s;
          result.lastRatio = p;
        } else {
          // 仍为铅笔状态
          s.element.style.strokeDashoffset = 0;
        }
      });
    }

    DrawEffects.ensureFilters(ctx.svgElement);
    return result;
  },

  /**
   * 粉笔手绘 - 粉笔纹理质感
   */
  applyChalk: function(ctx, strokeProgress) {
    DrawEffects.ensureFilters(ctx.svgElement);

    var result = DrawEffects.applyBasic(ctx, strokeProgress);

    // 应用粉笔滤镜
    ctx.strokes.forEach(function(s) {
      s.element.setAttribute('filter', 'url(#chalk-texture)');
      s.element.setAttribute('stroke-linecap', 'round');
      s.element.setAttribute('stroke-linejoin', 'round');
      // 略微加粗模拟粉笔
      var origWidth = parseFloat(s.originalStrokeWidth) || 2;
      s.element.setAttribute('stroke-width', (origWidth * 1.4).toFixed(1));
      s.element.setAttribute('stroke-opacity', '0.85');
    });

    return result;
  },

  // ==================== Fill 动画实现 ====================

  /**
   * 手绘+填充（增强版）- 描边后扫过式填充
   */
  applyDrawFill: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.clipPath = '';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = f.originalOpacity;
        // 从左到右扫过式填充
        f.element.style.clipPath = 'inset(0 ' + ((1 - ratio) * 100).toFixed(1) + '% 0 0)';
      } else {
        f.element.style.opacity = '0';
        f.element.style.clipPath = '';
      }
    });
  },

  /**
   * 记号笔涂色 - 粗笔触涂色
   */
  applyMarkerFill: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.clipPath = '';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = (parseFloat(f.originalOpacity) * 0.8).toFixed(2);
        // 多条水平扫过，模拟记号笔来回涂色
        var stripes = 5;
        var stripeH = 100 / stripes;
        var clipParts = [];
        for (var s = 0; s < stripes; s++) {
          var stripeProgress = Math.max(0, Math.min(1, (ratio * stripes - s * 0.3)));
          var dir = s % 2 === 0; // 交替方向
          var top = s * stripeH;
          var bottom = (s + 1) * stripeH;
          if (dir) {
            clipParts.push('polygon(' +
              '0% ' + top + '%, ' +
              (stripeProgress * 100) + '% ' + top + '%, ' +
              (stripeProgress * 100) + '% ' + bottom + '%, ' +
              '0% ' + bottom + '%)');
          } else {
            clipParts.push('polygon(' +
              (100 - stripeProgress * 100) + '% ' + top + '%, ' +
              '100% ' + top + '%, ' +
              '100% ' + bottom + '%, ' +
              (100 - stripeProgress * 100) + '% ' + bottom + '%)');
          }
        }
        // 无法用多个 clip-path 合并，简化为单一从上到下扫过
        var sweepY = ratio * 100;
        f.element.style.clipPath = 'inset(0 0 ' + (100 - sweepY) + '% 0)';
      } else {
        f.element.style.opacity = '0';
      }
    });
  },

  /**
   * 擦写显现 - 从左到右擦除式显现
   */
  applyWipeReveal: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.clipPath = '';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = f.originalOpacity;
        // 从左到右擦除显现
        var eased = DrawEffects.easing.easeInOut(ratio);
        f.element.style.clipPath = 'inset(0 ' + ((1 - eased) * 100).toFixed(1) + '% 0 0)';
      } else {
        f.element.style.opacity = '0';
        f.element.style.clipPath = '';
      }
    });
  },

  /**
   * 盖章显现 - scale 弹跳
   */
  applyStampReveal: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.transform = '';
        f.element.style.transformOrigin = 'center';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        // 盖章效果：从大到正常，带弹跳
        var scale;
        if (ratio < 0.5) {
          scale = 1.5 - 0.5 * (ratio / 0.5);
        } else {
          var bounce = DrawEffects.easing.elastic(ratio);
          scale = 1 + (1.0 - bounce) * 0.1;
        }
        f.element.style.opacity = (parseFloat(f.originalOpacity) * Math.min(1, ratio * 3)).toFixed(2);
        f.element.style.transform = 'scale(' + scale.toFixed(3) + ')';
        f.element.style.transformOrigin = 'center';
      } else {
        f.element.style.opacity = '0';
        f.element.style.transform = 'scale(1.5)';
        f.element.style.transformOrigin = 'center';
      }
    });
  },

  /**
   * 贴纸拼贴 - 逐个 rotate + scale 弹入
   */
  applyStickerPaste: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.transform = 'rotate(' + ((i % 2 === 0 ? 1 : -1) * 2) + 'deg)';
        f.element.style.transformOrigin = 'center';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        var eased = DrawEffects.easing.elastic(ratio);
        var rotation = (1 - eased) * (i % 2 === 0 ? 15 : -15);
        var scale = eased;
        f.element.style.opacity = (parseFloat(f.originalOpacity) * Math.min(1, ratio * 2)).toFixed(2);
        f.element.style.transform = 'scale(' + scale.toFixed(3) + ') rotate(' + rotation.toFixed(1) + 'deg)';
        f.element.style.transformOrigin = 'center';
      } else {
        f.element.style.opacity = '0';
        f.element.style.transform = 'scale(0) rotate(15deg)';
        f.element.style.transformOrigin = 'center';
      }
    });
  },

  /**
   * 荧光标注 - 半透明高亮扫过
   */
  applyHighlight: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.clipPath = '';
        // 荧光效果保留淡黄色调
        f.element.style.filter = 'saturate(1.3) brightness(1.1)';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = f.originalOpacity;
        // 像荧光笔一样从左到右涂过
        f.element.style.clipPath = 'inset(0 ' + ((1 - ratio) * 100).toFixed(1) + '% 0 0)';
        f.element.style.filter = 'saturate(1.5) brightness(1.2)';
      } else {
        f.element.style.opacity = '0';
        f.element.style.clipPath = '';
        f.element.style.filter = '';
      }
    });
  },

  /**
   * 蓝图显影 - 蓝色滤镜 → 正常颜色
   */
  applyBlueprint: function(ctx, fillProgress) {
    DrawEffects.ensureFilters(ctx.svgElement);
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.removeAttribute('filter');
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = (parseFloat(f.originalOpacity) * Math.min(1, ratio * 1.5)).toFixed(2);
        // 前半段蓝图滤镜，后半段渐变回正常
        if (ratio < 0.6) {
          f.element.setAttribute('filter', 'url(#blueprint-filter)');
        } else {
          f.element.removeAttribute('filter');
        }
      } else {
        f.element.style.opacity = '0';
      }
    });
  },

  /**
   * 漫画跳入 - scale(0) 弹出 + 旋转
   */
  applyComicPop: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.transform = '';
        f.element.style.transformOrigin = 'center';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        var eased = DrawEffects.easing.bounce(ratio);
        var scale = eased;
        var rotation = (1 - ratio) * 360;
        f.element.style.opacity = (parseFloat(f.originalOpacity) * Math.min(1, ratio * 2)).toFixed(2);
        f.element.style.transform = 'scale(' + scale.toFixed(3) + ') rotate(' + rotation.toFixed(0) + 'deg)';
        f.element.style.transformOrigin = 'center';
      } else {
        f.element.style.opacity = '0';
        f.element.style.transform = 'scale(0)';
        f.element.style.transformOrigin = 'center';
      }
    });
  },

  /**
   * 揭纸显现 - 3D 翻转
   */
  applyPeelReveal: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.style.transform = '';
        f.element.style.transformOrigin = 'left center';
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        var eased = DrawEffects.easing.easeOut(ratio);
        var angle = 90 * (1 - eased);
        f.element.style.opacity = (parseFloat(f.originalOpacity) * eased).toFixed(2);
        f.element.style.transform = 'perspective(800px) rotateY(' + angle.toFixed(1) + 'deg)';
        f.element.style.transformOrigin = 'left center';
      } else {
        f.element.style.opacity = '0';
        f.element.style.transform = 'perspective(800px) rotateY(90deg)';
        f.element.style.transformOrigin = 'left center';
      }
    });
  },

  /**
   * 水波浮现 - 水波纹渐显
   */
  applyWaterRipple: function(ctx, fillProgress) {
    DrawEffects.ensureFilters(ctx.svgElement);
    var count = ctx.fills.length;
    if (count === 0) return;

    // 动态更新波纹强度
    var waterTurb = ctx.svgElement.querySelector('#water-turb');
    if (waterTurb) {
      var turbScale = Math.max(0, 15 * (1 - fillProgress));
      var parent = waterTurb.closest('filter');
      if (parent) {
        var disp = parent.querySelector('feDisplacementMap');
        if (disp) disp.setAttribute('scale', turbScale.toFixed(1));
      }
    }

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
        f.element.removeAttribute('filter');
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = (parseFloat(f.originalOpacity) * ratio).toFixed(2);
        f.element.setAttribute('filter', 'url(#water-ripple)');
      } else {
        f.element.style.opacity = '0';
      }
    });
  },

  // ==================== 分发器 ====================

  /**
   * 根据效果类型应用 stroke 进度
   * @param {string} effect - 效果名称
   * @param {Object} ctx - 上下文 { strokes, fills, weights, weightedTotal, svgElement }
   * @param {number} strokeProgress - 0~1
   * @returns {{ lastPath, lastRatio }}
   */
  applyStrokeEffect: function(effect, ctx, strokeProgress) {
    switch (effect) {
      case 'hookEnd':       return this.applyHookEnd(ctx, strokeProgress);
      case 'cornerSlow':    return this.applyCornerSlow(ctx, strokeProgress);
      case 'multiPass':     return this.applyMultiPass(ctx, strokeProgress);
      case 'partialRedraw': return this.applyPartialRedraw(ctx, strokeProgress);
      case 'multiStroke':   return this.applyMultiStroke(ctx, strokeProgress);
      case 'eraserCorrect': return this.applyEraserCorrect(ctx, strokeProgress);
      case 'spotlight':     return this.applySpotlight(ctx, strokeProgress);
      case 'pencilDraft':   return this.applyPencilDraft(ctx, strokeProgress);
      case 'chalk':         return this.applyChalk(ctx, strokeProgress);
      default:              return this.applyBasic(ctx, strokeProgress);
    }
  },

  /**
   * 根据效果类型应用 fill 进度
   * @param {string} effect - 效果名称
   * @param {Object} ctx - 上下文
   * @param {number} fillProgress - 0~1
   */
  applyFillEffect: function(effect, ctx, fillProgress) {
    switch (effect) {
      case 'drawFill':      this.applyDrawFill(ctx, fillProgress); break;
      case 'markerFill':    this.applyMarkerFill(ctx, fillProgress); break;
      case 'wipeReveal':    this.applyWipeReveal(ctx, fillProgress); break;
      case 'stampReveal':   this.applyStampReveal(ctx, fillProgress); break;
      case 'stickerPaste':  this.applyStickerPaste(ctx, fillProgress); break;
      case 'highlight':     this.applyHighlight(ctx, fillProgress); break;
      case 'blueprint':     this.applyBlueprint(ctx, fillProgress); break;
      case 'comicPop':      this.applyComicPop(ctx, fillProgress); break;
      case 'peelReveal':    this.applyPeelReveal(ctx, fillProgress); break;
      case 'waterRipple':   this.applyWaterRipple(ctx, fillProgress); break;
      default:              this.applyDefaultFill(ctx, fillProgress); break;
    }
  },

  /**
   * 默认填充（原始淡入逻辑）
   */
  applyDefaultFill: function(ctx, fillProgress) {
    var count = ctx.fills.length;
    if (count === 0) return;

    ctx.fills.forEach(function(f, i) {
      var itemStart = i / count;
      var itemEnd = (i + 1) / count;
      if (fillProgress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
      } else if (fillProgress > itemStart) {
        var ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = (ratio * parseFloat(f.originalOpacity)).toFixed(2);
      } else {
        f.element.style.opacity = '0';
      }
    });
  },

  /**
   * 判断效果是否为 fill 类型
   */
  isFillEffect: function(effect) {
    var info = this.EFFECTS[effect];
    return info && info.category === 'fill';
  },

  /**
   * 获取效果的 stroke 和 fill 阶段占比
   * fill 类效果：stroke 占 50%，fill 占 50%（更多时间给 fill 动画）
   * stroke 类效果：stroke 占 85%，fill 占 15%（默认）
   */
  getPhaseRatio: function(effect) {
    if (this.isFillEffect(effect)) {
      return { stroke: 0.5, fill: 0.5 };
    }
    return { stroke: 0.85, fill: 0.15 };
  },

  /**
   * 清理效果产生的副作用（重置 SVG 元素状态）
   */
  cleanup: function(ctx) {
    if (!ctx) return;
    ctx.strokes.forEach(function(s) {
      s.element.setAttribute('stroke', s.originalStroke);
      s.element.setAttribute('stroke-width', s.originalStrokeWidth);
      s.element.setAttribute('stroke-opacity', '1');
      s.element.removeAttribute('filter');
      s.element.style.transform = '';
    });
    ctx.fills.forEach(function(f) {
      f.element.style.transform = '';
      f.element.style.transformOrigin = '';
      f.element.style.clipPath = '';
      f.element.style.filter = '';
      f.element.removeAttribute('filter');
    });
    // 移除聚光 group
    if (ctx.svgElement) {
      var spotGroup = ctx.svgElement.querySelector('#spotlight-content');
      if (spotGroup) {
        spotGroup.removeAttribute('mask');
      }
    }
    ctx._redrawIndices = null;
  },
};
