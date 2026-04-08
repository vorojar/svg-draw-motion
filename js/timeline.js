/**
 * Timeline - 场景时间线管理
 *
 * 管理多个场景，按顺序播放，支持转场
 */
class Timeline {
  constructor() {
    this.scenes = [];
    this.currentIndex = -1;
    this._onChange = null;
  }

  onChange(cb) { this._onChange = cb; }

  /**
   * 添加 SVG 场景
   */
  addSVGScene(svgString, name = '场景') {
    const scene = {
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'svg',
      name,
      svgString,
      title: '',
      subtitle: '',
      titleColor: '#1a1a1a',
      subtitleColor: '#555555',
      duration: 8,          // 秒
      textDelay: 0.7,       // 文字出现时机（0~1 的进度比例）
      transition: 'fade',   // fade | none
      bgColor: '#f0ece7',
      audio: null,           // { base64, name, duration } — 场景配音
      pathSettings: null,    // [{ speed: 1, delay: 0, pause: 0 }] — 逐路径控制
      drawEffect: 'basic',   // 绘制效果
      textBlocks: [],        // 文字块数组
    };
    this.scenes.push(scene);
    if (this.currentIndex === -1) this.currentIndex = 0;
    this._emit();
    return scene;
  }

  /**
   * 添加纯文字场景
   */
  addTextScene() {
    const scene = {
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'text',
      name: '文字场景',
      svgString: null,
      title: '标题文字',
      subtitle: '副标题或说明文字',
      titleColor: '#1a1a1a',
      subtitleColor: '#555555',
      duration: 4,
      textDelay: 0.1,
      transition: 'fade',
      bgColor: '#f0ece7',
      audio: null,           // { base64, name, duration } — 场景配音
      pathSettings: null,    // [{ speed: 1, delay: 0, pause: 0 }] — 逐路径控制
      drawEffect: 'basic',   // 绘制效果
      textBlocks: [
        { text: '标题文字', position: 'center', fontSize: 'large', color: '#1a1a1a', animation: 'fade', delay: 0.1 },
        { text: '副标题或说明文字', position: 'center', fontSize: 'medium', color: '#555555', animation: 'fade', delay: 0.1 },
      ],
    };
    this.scenes.push(scene);
    if (this.currentIndex === -1) this.currentIndex = 0;
    this._emit();
    return scene;
  }

  /**
   * 删除场景
   */
  removeScene(id) {
    const idx = this.scenes.findIndex(s => s.id === id);
    if (idx === -1) return;
    this.scenes.splice(idx, 1);
    if (this.currentIndex >= this.scenes.length) {
      this.currentIndex = this.scenes.length - 1;
    }
    this._emit();
  }

  /**
   * 移动场景位置
   */
  moveScene(id, direction) {
    const idx = this.scenes.findIndex(s => s.id === id);
    if (idx === -1) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= this.scenes.length) return;
    [this.scenes[idx], this.scenes[newIdx]] = [this.scenes[newIdx], this.scenes[idx]];
    if (this.currentIndex === idx) this.currentIndex = newIdx;
    else if (this.currentIndex === newIdx) this.currentIndex = idx;
    this._emit();
  }

  /**
   * 更新场景属性
   */
  updateScene(id, props) {
    const scene = this.scenes.find(s => s.id === id);
    if (!scene) return;
    Object.assign(scene, props);
    this._emit();
  }

  /**
   * 拖拽重新排序场景
   */
  reorderScene(id, newIndex) {
    const oldIdx = this.scenes.findIndex(s => s.id === id);
    if (oldIdx === -1 || newIndex === oldIdx) return;
    const [scene] = this.scenes.splice(oldIdx, 1);
    this.scenes.splice(newIndex, 0, scene);
    this.currentIndex = newIndex;
    this._emit();
  }

  /**
   * 选中场景
   */
  selectScene(id) {
    const idx = this.scenes.findIndex(s => s.id === id);
    if (idx !== -1) this.currentIndex = idx;
    this._emit();
  }

  get currentScene() {
    return this.scenes[this.currentIndex] || null;
  }

  /**
   * 计算总时长（秒）
   */
  get totalDuration() {
    return this.scenes.reduce((sum, s) => sum + s.duration, 0);
  }

  /**
   * 根据全局时间定位到对应场景和场景内进度
   * @param {number} globalTime - 全局时间（秒）
   * @returns {{ sceneIndex: number, sceneProgress: number, scene: Object } | null}
   */
  getSceneAtTime(globalTime) {
    let accumulated = 0;
    for (let i = 0; i < this.scenes.length; i++) {
      const scene = this.scenes[i];
      if (globalTime < accumulated + scene.duration) {
        return {
          sceneIndex: i,
          sceneProgress: (globalTime - accumulated) / scene.duration,
          scene,
        };
      }
      accumulated += scene.duration;
    }
    // 超出末尾
    if (this.scenes.length > 0) {
      return {
        sceneIndex: this.scenes.length - 1,
        sceneProgress: 1,
        scene: this.scenes[this.scenes.length - 1],
      };
    }
    return null;
  }

  _emit() {
    if (this._onChange) this._onChange();
  }

  /**
   * 迁移旧格式场景：将 title/subtitle 转为 textBlocks
   */
  static migrateScene(scene) {
    if (!scene.drawEffect) scene.drawEffect = 'basic';
    if (!scene.textBlocks) {
      scene.textBlocks = [];
      if (scene.title) {
        scene.textBlocks.push({
          text: scene.title,
          position: scene.type === 'text' ? 'center' : 'bottom',
          fontSize: 'large',
          color: scene.titleColor || '#1a1a1a',
          animation: 'fade',
          delay: scene.textDelay || 0.7,
        });
      }
      if (scene.subtitle) {
        scene.textBlocks.push({
          text: scene.subtitle,
          position: scene.type === 'text' ? 'center' : 'bottom',
          fontSize: 'medium',
          color: scene.subtitleColor || '#555555',
          animation: 'fade',
          delay: scene.textDelay || 0.7,
        });
      }
    }
    return scene;
  }
}
