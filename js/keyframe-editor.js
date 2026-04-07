/**
 * KeyframeEditor - 关键帧动画编辑器
 *
 * 支持对场景中的元素设置关键帧：
 * - 位置 (x, y)
 * - 透明度 (opacity)
 * - 缩放 (scale)
 * - 旋转 (rotation)
 *
 * 关键帧数据存储在 scene.keyframes 数组中，
 * 每个关键帧: { time: 0~1, target: 'svg'|'text-0'|'text-1', props: { x, y, opacity, scale, rotation } }
 */
class KeyframeEditor {
  constructor() {
    this.visible = false;
    this.currentScene = null;
    this.selectedKeyframe = -1;
  }

  /**
   * 获取场景在指定进度下的关键帧插值结果
   * @param {Object} scene - 场景对象
   * @param {number} progress - 0~1
   * @param {string} target - 目标元素标识
   * @returns {{ x: number, y: number, opacity: number, scale: number, rotation: number } | null}
   */
  static interpolate(scene, progress, target) {
    if (!scene.keyframes || scene.keyframes.length === 0) return null;

    const frames = scene.keyframes
      .filter(k => k.target === target)
      .sort((a, b) => a.time - b.time);

    if (frames.length === 0) return null;

    // 在第一个关键帧之前，使用第一帧的值
    if (progress <= frames[0].time) {
      return Object.assign({}, frames[0].props);
    }

    // 在最后一个关键帧之后，使用最后帧的值
    if (progress >= frames[frames.length - 1].time) {
      return Object.assign({}, frames[frames.length - 1].props);
    }

    // 找到前后两个关键帧，线性插值
    for (let i = 0; i < frames.length - 1; i++) {
      const a = frames[i];
      const b = frames[i + 1];
      if (progress >= a.time && progress <= b.time) {
        const t = (progress - a.time) / (b.time - a.time);
        return KeyframeEditor._lerp(a.props, b.props, t);
      }
    }

    return null;
  }

  /**
   * 线性插值两个属性对象
   */
  static _lerp(propsA, propsB, t) {
    const result = {};
    const keys = ['x', 'y', 'opacity', 'scale', 'rotation'];
    keys.forEach(key => {
      const a = propsA[key] !== undefined ? propsA[key] : KeyframeEditor._defaults[key];
      const b = propsB[key] !== undefined ? propsB[key] : KeyframeEditor._defaults[key];
      result[key] = a + (b - a) * t;
    });
    return result;
  }

  /**
   * 添加关键帧到场景
   */
  static addKeyframe(scene, time, target, props) {
    if (!scene.keyframes) scene.keyframes = [];
    // 如果同一时间同一目标已有关键帧，更新它
    const existing = scene.keyframes.find(k => k.target === target && Math.abs(k.time - time) < 0.01);
    if (existing) {
      Object.assign(existing.props, props);
    } else {
      scene.keyframes.push({
        time: Math.round(time * 100) / 100,
        target,
        props: Object.assign({}, KeyframeEditor._defaults, props),
      });
    }
    scene.keyframes.sort((a, b) => a.time - b.time);
  }

  /**
   * 移除关键帧
   */
  static removeKeyframe(scene, index) {
    if (scene.keyframes && scene.keyframes[index]) {
      scene.keyframes.splice(index, 1);
    }
  }

  /**
   * 将关键帧插值结果应用到 DOM 元素
   */
  static applyToElement(element, interpolated) {
    if (!interpolated || !element) return;

    const transforms = [];
    if (interpolated.x !== 0 || interpolated.y !== 0) {
      transforms.push('translate(' + interpolated.x + 'px, ' + interpolated.y + 'px)');
    }
    if (interpolated.scale !== 1) {
      transforms.push('scale(' + interpolated.scale + ')');
    }
    if (interpolated.rotation !== 0) {
      transforms.push('rotate(' + interpolated.rotation + 'deg)');
    }

    element.style.transform = transforms.length > 0 ? transforms.join(' ') : '';
    element.style.opacity = interpolated.opacity;
  }

  /**
   * 渲染关键帧编辑器面板 HTML
   */
  static renderPanel(scene) {
    if (!scene) return '<div class="empty-hint"><p>请先选择场景</p></div>';

    const keyframes = scene.keyframes || [];

    let html = '<div class="keyframe-panel">';
    html += '<div class="kf-header">';
    html += '<span class="kf-title">关键帧</span>';
    html += '<button class="btn-small" id="btn-add-kf">+ 添加</button>';
    html += '</div>';

    if (keyframes.length === 0) {
      html += '<p class="kf-empty">暂无关键帧。点击「+ 添加」在当前进度添加一个。</p>';
    } else {
      html += '<div class="kf-list">';
      keyframes.forEach(function(kf, idx) {
        html += '<div class="kf-item" data-kf-idx="' + idx + '">';
        html += '<span class="kf-time">' + Math.round(kf.time * 100) + '%</span>';
        html += '<span class="kf-target">' + kf.target + '</span>';
        html += '<span class="kf-props">';
        if (kf.props.opacity !== 1) html += 'α:' + kf.props.opacity.toFixed(1) + ' ';
        if (kf.props.scale !== 1) html += 's:' + kf.props.scale.toFixed(1) + ' ';
        if (kf.props.x !== 0 || kf.props.y !== 0) html += 'xy:' + Math.round(kf.props.x) + ',' + Math.round(kf.props.y) + ' ';
        if (kf.props.rotation !== 0) html += 'r:' + Math.round(kf.props.rotation) + '° ';
        html += '</span>';
        html += '<button class="card-btn del" data-kf-del="' + idx + '">✕</button>';
        html += '</div>';
      });
      html += '</div>';
    }

    html += '</div>';
    return html;
  }
}

// 默认属性值
KeyframeEditor._defaults = { x: 0, y: 0, opacity: 1, scale: 1, rotation: 0 };
