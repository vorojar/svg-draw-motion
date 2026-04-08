/**
 * Animator - SVG 手绘动画引擎
 *
 * 核心能力：
 * 1. stroke-dasharray/dashoffset 逐段绘制
 * 2. 笔尖跟随当前绘制位置
 * 3. 填充区域在轮廓完成后淡入
 * 4. 速度控制、进度 seek、暂停/恢复/重播
 * 5. 20 种绘制效果（通过 DrawEffects 分发）
 */
class Animator {
  constructor(container, penTip) {
    this.container = container;
    this.penTip = penTip;
    this.svgElement = null;
    this.strokes = [];
    this.fills = [];
    this.totalLength = 0;         // 所有 stroke 路径总长度
    this.speed = 1;
    this.playing = false;
    this.animationId = null;
    this.progress = 0;            // 0 ~ 1
    this.startTime = null;
    this.pausedAt = 0;
    this.baseDuration = 0;        // 基准总时长（毫秒）
    this.drawEffect = 'basic';    // 当前绘制效果

    // 回调
    this._onProgress = null;
    this._onComplete = null;
    this._onStatusChange = null;
  }

  onProgress(cb) { this._onProgress = cb; }
  onComplete(cb) { this._onComplete = cb; }
  onStatusChange(cb) { this._onStatusChange = cb; }

  /**
   * 加载解析后的 SVG 数据
   */
  load(parsed, pathSettings, drawEffect) {
    this.stop();
    this.container.innerHTML = '';

    this.svgElement = parsed.svgElement;
    this.strokes = parsed.strokes;
    this.fills = parsed.fills;
    this.pathSettings = pathSettings || null;
    this.drawEffect = drawEffect || 'basic';

    // 计算总长度和基准时长
    this.totalLength = this.strokes.reduce((sum, s) => sum + s.length, 0);
    this.baseDuration = Math.max(8000, Math.min(30000, (this.totalLength / 80) * 1000));

    // 初始化所有 stroke 路径
    this.strokes.forEach(s => {
      s.element.style.strokeDasharray = s.length;
      s.element.style.strokeDashoffset = s.length;
      s.element.setAttribute('fill', 'none');
    });

    // 隐藏所有填充区域
    this.fills.forEach(f => {
      f.element.style.opacity = '0';
      f.element.style.transition = 'opacity 0.5s ease-in';
    });

    this.container.appendChild(this.svgElement);
    this.progress = 0;
    this.pausedAt = 0;

    // 预计算权重（供效果使用）
    this._computeWeights();
  }

  /**
   * 设置绘制效果
   */
  setDrawEffect(effect) {
    this.drawEffect = effect || 'basic';
  }

  /**
   * 开始播放
   */
  play() {
    if (this.playing) return;
    if (!this.svgElement) return;

    this.playing = true;
    this.penTip.classList.add('visible');
    this._emitStatus('正在绘制...');

    const now = performance.now();
    this.startTime = now - (this.pausedAt * this.baseDuration / this.speed);

    const animate = (timestamp) => {
      if (!this.playing) return;

      const elapsed = (timestamp - this.startTime) * this.speed;
      this.progress = Math.min(1, elapsed / this.baseDuration);

      this._applyProgress(this.progress);

      if (this._onProgress) {
        this._onProgress(this.progress);
      }

      if (this.progress >= 1) {
        this._finishAnimation();
        return;
      }

      this.animationId = requestAnimationFrame(animate);
    };

    this.animationId = requestAnimationFrame(animate);
  }

  /**
   * 暂停
   */
  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.pausedAt = this.progress;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this._emitStatus('已暂停');
  }

  /**
   * 停止并重置
   */
  stop() {
    this.playing = false;
    this.progress = 0;
    this.pausedAt = 0;
    this.startTime = null;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.penTip.classList.remove('visible');

    // 清理效果副作用
    if (this.strokes.length > 0 && typeof DrawEffects !== 'undefined') {
      DrawEffects.cleanup(this._getEffectContext());
    }
  }

  /**
   * 重新播放
   */
  replay() {
    this.stop();
    this.strokes.forEach(s => {
      s.element.style.strokeDashoffset = s.length;
      s.element.setAttribute('fill', 'none');
    });
    this.fills.forEach(f => {
      f.element.style.transition = 'none';
      f.element.style.opacity = '0';
      void f.element.offsetWidth;
      f.element.style.transition = 'opacity 0.5s ease-in';
    });
    if (this._onProgress) this._onProgress(0);
    this.play();
  }

  /**
   * 设置播放速度
   */
  setSpeed(multiplier) {
    if (this.playing) {
      this.pausedAt = this.progress;
      const now = performance.now();
      this.startTime = now - (this.pausedAt * this.baseDuration / multiplier);
    }
    this.speed = multiplier;
  }

  /**
   * 跳转到指定进度（0~1）
   */
  seekTo(progress) {
    this.progress = Math.max(0, Math.min(1, progress));
    this.pausedAt = this.progress;

    if (this.playing) {
      const now = performance.now();
      this.startTime = now - (this.pausedAt * this.baseDuration / this.speed);
    }

    this._applyProgress(this.progress);

    if (this._onProgress) {
      this._onProgress(this.progress);
    }

    if (this.progress >= 1 && !this.playing) {
      this._showFills();
      this.penTip.classList.remove('visible');
      this._emitStatus('已完成，可重新播放');
    }
  }

  /**
   * 预计算路径权重
   */
  _computeWeights() {
    var ps = this.pathSettings;
    this._weightedTotal = 0;
    this._weights = this.strokes.map(function(s, i) {
      var setting = ps && ps[i] ? ps[i] : null;
      var speedFactor = setting ? (1 / Math.max(0.1, setting.speed || 1)) : 1;
      var delayW = setting ? (setting.delay || 0) * 80 : 0;
      var pauseW = setting ? (setting.pause || 0) * 80 : 0;
      var w = s.length * speedFactor + delayW + pauseW;
      return { total: w, delay: delayW, pause: pauseW, draw: s.length * speedFactor };
    });
    this._weights.forEach(function(w) { this._weightedTotal += w.total; }.bind(this));
  }

  /**
   * 获取效果上下文
   */
  _getEffectContext() {
    return {
      strokes: this.strokes,
      fills: this.fills,
      weights: this._weights || [],
      weightedTotal: this._weightedTotal || 0,
      svgElement: this.svgElement,
    };
  }

  /**
   * 根据总进度更新所有路径状态
   */
  _applyProgress(progress) {
    var effect = this.drawEffect || 'basic';
    var useEffects = typeof DrawEffects !== 'undefined';

    // 获取阶段占比
    var phases = useEffects ? DrawEffects.getPhaseRatio(effect) : { stroke: 0.85, fill: 0.15 };
    var strokePhase = phases.stroke;
    var strokeProgress = Math.min(1, progress / strokePhase);
    var fillProgress = progress > strokePhase ? (progress - strokePhase) / (1 - strokePhase) : 0;

    var lastVisiblePath = null;
    var lastDrawnRatio = 0;

    if (useEffects) {
      // 使用效果引擎
      var ctx = this._getEffectContext();
      var strokeEffect = DrawEffects.isFillEffect(effect) ? 'basic' : effect;
      var fillEffect = DrawEffects.isFillEffect(effect) ? effect : null;

      var result = DrawEffects.applyStrokeEffect(strokeEffect, ctx, strokeProgress);
      lastVisiblePath = result.lastPath;
      lastDrawnRatio = result.lastRatio;

      // 处理填充
      if (fillProgress > 0) {
        if (fillEffect) {
          DrawEffects.applyFillEffect(fillEffect, ctx, fillProgress);
        } else {
          DrawEffects.applyDefaultFill(ctx, fillProgress);
        }
      } else {
        this.fills.forEach(function(f) { f.element.style.opacity = '0'; });
      }
    } else {
      // 降级：无 DrawEffects 时使用内联逻辑
      var drawnWeight = strokeProgress * this._weightedTotal;
      var accumulated = 0;

      this.strokes.forEach(function(s, i) {
        var w = this._weights[i];
        var pathStart = accumulated + w.delay;
        var pathEnd = pathStart + w.draw;

        if (drawnWeight >= pathEnd + w.pause) {
          s.element.style.strokeDashoffset = 0;
        } else if (drawnWeight > pathStart && drawnWeight <= pathEnd) {
          var pathProgress = (drawnWeight - pathStart) / w.draw;
          s.element.style.strokeDashoffset = s.length * (1 - pathProgress);
          lastVisiblePath = s;
          lastDrawnRatio = pathProgress;
        } else {
          s.element.style.strokeDashoffset = s.length;
        }
        accumulated += w.total;
      }.bind(this));

      if (fillProgress > 0) {
        this._applyFillProgress(fillProgress);
      } else {
        this.fills.forEach(function(f) { f.element.style.opacity = '0'; });
      }
    }

    // 更新笔尖位置
    if (lastVisiblePath && strokeProgress < 1) {
      this._updatePenTip(lastVisiblePath, lastDrawnRatio);
      this.penTip.classList.add('visible');
    } else if (strokeProgress >= 1) {
      this.penTip.classList.remove('visible');
    }
  }

  /**
   * 更新笔尖位置
   */
  _updatePenTip(strokeItem, ratio) {
    const pathEl = strokeItem.element;
    const point = pathEl.getPointAtLength(ratio * strokeItem.length);

    const svg = this.svgElement;
    const svgRect = svg.getBoundingClientRect();
    const canvasRect = this.penTip.parentElement.getBoundingClientRect();
    const viewBox = svg.viewBox.baseVal;

    if (!viewBox || viewBox.width === 0) return;

    const scaleX = svgRect.width / viewBox.width;
    const scaleY = svgRect.height / viewBox.height;

    const screenX = svgRect.left - canvasRect.left + (point.x - viewBox.x) * scaleX;
    const screenY = svgRect.top - canvasRect.top + (point.y - viewBox.y) * scaleY;

    this.penTip.style.left = screenX + 'px';
    this.penTip.style.top = screenY + 'px';
  }

  /**
   * 按进度淡入填充（降级用）
   */
  _applyFillProgress(progress) {
    const count = this.fills.length;
    if (count === 0) return;

    this.fills.forEach((f, i) => {
      const itemStart = i / count;
      const itemEnd = (i + 1) / count;
      if (progress >= itemEnd) {
        f.element.style.opacity = f.originalOpacity;
      } else if (progress > itemStart) {
        const ratio = (progress - itemStart) / (itemEnd - itemStart);
        f.element.style.opacity = (ratio * parseFloat(f.originalOpacity)).toFixed(2);
      } else {
        f.element.style.opacity = '0';
      }
    });
  }

  /**
   * 显示所有填充（完成时调用）
   */
  _showFills() {
    this.fills.forEach(f => {
      f.element.style.opacity = f.originalOpacity;
      f.element.style.clipPath = '';
      f.element.style.transform = '';
      f.element.style.filter = '';
      f.element.removeAttribute('filter');
    });
  }

  /**
   * 动画完成
   */
  _finishAnimation() {
    this.playing = false;
    this.progress = 1;
    this.penTip.classList.remove('visible');
    this._showFills();

    // 清理效果副作用
    if (typeof DrawEffects !== 'undefined') {
      DrawEffects.cleanup(this._getEffectContext());
    }

    this._emitStatus('已完成，可重新播放');
    if (this._onComplete) this._onComplete();
  }

  _emitStatus(text) {
    if (this._onStatusChange) this._onStatusChange(text);
  }
}
