/**
 * ProjectManager - 项目文件保存/加载
 *
 * 将 timeline.scenes 序列化为 JSON 文件，支持保存和恢复
 */
const ProjectManager = {
  /** 当前项目版本号 */
  VERSION: 1,

  /**
   * 保存项目 — 序列化 timeline.scenes 并触发 .json 文件下载
   * @param {Timeline} timeline
   */
  save(timeline, audioManager) {
    const data = {
      version: this.VERSION,
      name: '未命名项目',
      createdAt: new Date().toISOString(),
      scenes: timeline.scenes,
      bgm: audioManager ? audioManager.getBGMData() : null,
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'svg-draw-motion-project.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  /**
   * 加载项目 — 读取 .json 文件并恢复 timeline.scenes
   * @param {File} file
   * @param {Timeline} timeline
   * @returns {Promise<void>}
   */
  load(file, timeline, audioManager) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);

          // 基本校验
          if (!data || !Array.isArray(data.scenes)) {
            throw new Error('无效的项目文件格式');
          }

          // 清空现有场景
          timeline.scenes.length = 0;
          timeline.currentIndex = -1;

          // 恢复场景数据（保留所有字段，仅补齐缺失的必要默认值）
          data.scenes.forEach(s => {
            const scene = Object.assign({
              id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              type: 'text',
              name: '未命名',
              svgString: null,
              title: '',
              subtitle: '',
              titleColor: '#1a1a1a',
              subtitleColor: '#555555',
              duration: 4,
              textDelay: 0.5,
              transition: 'fade',
              bgColor: '#f0ece7',
              audio: null,
              textBlocks: null,
            }, s);
            // 迁移旧格式场景
            Timeline.migrateScene(scene);
            timeline.scenes.push(scene);
          });

          // 恢复 BGM
          if (audioManager && data.bgm) {
            audioManager.setBGM(data.bgm);
          }

          // 选中第一个场景
          if (timeline.scenes.length > 0) {
            timeline.currentIndex = 0;
          }

          resolve();
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsText(file);
    });
  },
};
