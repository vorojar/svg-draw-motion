/**
 * AudioManager - 音频管理器
 *
 * 管理全局背景音乐（BGM）和场景配音
 * - BGM: 循环播放，音量较低
 * - 场景配音: 每个场景可选，切换场景时自动切换
 */
class AudioManager {
  constructor() {
    this.audioContext = null;  // 延迟初始化 AudioContext
    this.bgmAudio = null;     // HTMLAudioElement for BGM
    this.sceneAudio = null;   // HTMLAudioElement for current scene narration
    this.bgmData = null;      // { base64, name, duration }
    this._currentSceneId = null; // 当前播放配音的场景 ID
  }

  /**
   * 初始化 AudioContext（必须在用户交互后调用）
   */
  init() {
    if (!this.audioContext) {
      this.audioContext = new AudioContext();
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  /**
   * 从 File 读取音频，返回 { base64, name, duration }
   * @param {File} file
   * @returns {Promise<{base64: string, name: string, duration: number}>}
   */
  async loadAudioFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const audio = new Audio(e.target.result);
        audio.onloadedmetadata = () => {
          resolve({
            base64: e.target.result,  // data:audio/xxx;base64,...
            name: file.name,
            duration: audio.duration,
          });
        };
        audio.onerror = () => reject(new Error('无法加载音频'));
      };
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * 设置全局 BGM
   * @param {Object|null} audioData - { base64, name, duration } 或 null 清除
   */
  setBGM(audioData) {
    // 停止当前 BGM
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }

    if (audioData) {
      this.bgmData = audioData;
      this.bgmAudio = new Audio(audioData.base64);
      this.bgmAudio.loop = true;
      this.bgmAudio.volume = 0.3;
    } else {
      this.bgmData = null;
    }
  }

  /**
   * 播放音频（场景切换时调用）
   * @param {number} globalTime - 当前全局时间（秒）
   * @param {Object} scene - 当前场景对象
   * @param {number} sceneStartTime - 当前场景在时间线中的起始时间
   */
  play(globalTime, scene, sceneStartTime) {
    this.init();

    // BGM: 播放状态检查
    if (this.bgmAudio && this.bgmAudio.paused) {
      this.bgmAudio.currentTime = globalTime % (this.bgmAudio.duration || 1);
      this.bgmAudio.play().catch(() => {});
    }

    // 场景配音: 仅在场景切换时更换
    if (scene && scene.id !== this._currentSceneId) {
      this._currentSceneId = scene.id;

      // 停止旧的场景配音
      if (this.sceneAudio) {
        this.sceneAudio.pause();
        this.sceneAudio = null;
      }

      // 播放新场景配音
      if (scene.audio && scene.audio.base64) {
        this.sceneAudio = new Audio(scene.audio.base64);
        this.sceneAudio.volume = 1.0;
        this.sceneAudio.play().catch(() => {});
      }
    }
  }

  /**
   * 停止所有音频
   */
  stop() {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.currentTime = 0;
    }
    if (this.sceneAudio) {
      this.sceneAudio.pause();
      this.sceneAudio = null;
    }
    this._currentSceneId = null;
  }

  /**
   * Seek 到指定时间
   * @param {number} globalTime - 全局时间（秒）
   * @param {Object} scene - 当前场景对象
   * @param {number} sceneStartTime - 当前场景在时间线中的起始时间
   */
  seek(globalTime, scene, sceneStartTime) {
    // BGM seek
    if (this.bgmAudio) {
      this.bgmAudio.currentTime = globalTime % (this.bgmAudio.duration || 1);
    }

    // 场景配音 seek
    if (this.sceneAudio) {
      this.sceneAudio.pause();
      this.sceneAudio = null;
    }
    this._currentSceneId = null;

    if (scene && scene.audio && scene.audio.base64) {
      const sceneElapsed = globalTime - sceneStartTime;
      if (sceneElapsed >= 0 && sceneElapsed < (scene.audio.duration || Infinity)) {
        this.sceneAudio = new Audio(scene.audio.base64);
        this.sceneAudio.volume = 1.0;
        this.sceneAudio.currentTime = sceneElapsed;
        this._currentSceneId = scene.id;
        // 不自动播放，等 play() 调用
      }
    }
  }

  /**
   * 同步音频与播放时间（每帧调用，修正漂移）
   * @param {number} globalTime - 全局时间（秒）
   * @param {Object} scene - 当前场景
   * @param {number} sceneStartTime - 场景起始时间
   */
  sync(globalTime, scene, sceneStartTime) {
    // BGM 时间同步（容忍 0.3s 漂移）
    if (this.bgmAudio && !this.bgmAudio.paused) {
      const expectedTime = globalTime % (this.bgmAudio.duration || 1);
      if (Math.abs(this.bgmAudio.currentTime - expectedTime) > 0.3) {
        this.bgmAudio.currentTime = expectedTime;
      }
    }

    // 场景配音时间同步
    if (this.sceneAudio && !this.sceneAudio.paused && scene) {
      const sceneElapsed = globalTime - sceneStartTime;
      if (Math.abs(this.sceneAudio.currentTime - sceneElapsed) > 0.3) {
        this.sceneAudio.currentTime = Math.max(0, sceneElapsed);
      }
    }
  }

  /**
   * 获取当前音频播放状态（用于 UI 指示）
   * @returns {{ bgmPlaying: boolean, narrationPlaying: boolean, narrationProgress: number }}
   */
  getPlaybackState() {
    return {
      bgmPlaying: this.bgmAudio ? !this.bgmAudio.paused : false,
      narrationPlaying: this.sceneAudio ? !this.sceneAudio.paused : false,
      narrationProgress: this.sceneAudio && this.sceneAudio.duration
        ? this.sceneAudio.currentTime / this.sceneAudio.duration
        : 0,
    };
  }

  /**
   * 获取 BGM 数据（用于序列化）
   * @returns {Object|null}
   */
  getBGMData() {
    return this.bgmData;
  }
}
