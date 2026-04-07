/**
 * Exporter - 将画布动画导出为视频
 *
 * 支持：
 * - WebM 直接导出（MediaRecorder）
 * - MP4 导出（MediaRecorder + ffmpeg.wasm 转码）
 * - 音频混合（配音 + BGM）
 */
class Exporter {
  constructor() {
    this._onProgress = null;
    this._onComplete = null;
    this._cancelled = false;
    this._ffmpeg = null;
  }

  onProgress(cb) { this._onProgress = cb; }
  onComplete(cb) { this._onComplete = cb; }

  cancel() { this._cancelled = true; }

  /**
   * 加载 ffmpeg.wasm（懒加载，只在需要 MP4 时加载）
   */
  async _loadFFmpeg(onStatus) {
    if (this._ffmpeg) return this._ffmpeg;

    onStatus('正在加载 ffmpeg.wasm（首次约需 30s）...');

    // 动态加载 ffmpeg.wasm 的 ESM 模块
    const { FFmpeg } = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js');
    const { toBlobURL } = await import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js');

    const ffmpeg = new FFmpeg();

    const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
    const ffmpegBaseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm';
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      workerURL: await toBlobURL(`${ffmpegBaseURL}/worker.js`, 'text/javascript'),
    });

    this._ffmpeg = ffmpeg;
    return ffmpeg;
  }

  /**
   * 导出视频
   * @param {Object} options
   * @param {number} options.width
   * @param {number} options.height
   * @param {string} options.bgColor
   * @param {Function} options.renderFrame - (canvas, ctx, globalTime) => Promise<void>
   * @param {number} options.totalDuration - 总时长（秒）
   * @param {number} options.fps - 帧率
   * @param {string} options.format - 'webm' | 'mp4'
   * @param {Array} options.audioTracks - [{ base64, startTime, duration }] 场景配音
   * @param {Object|null} options.bgm - { base64 } 背景音乐
   * @param {Function} options.onStatus - 状态回调
   */
  async export({
    width, height, bgColor, renderFrame, totalDuration,
    fps = 30, format = 'mp4', audioTracks = [], bgm = null, onStatus = () => {}
  }) {
    this._cancelled = false;

    // Step 1: 渲染视频帧为 WebM
    onStatus('渲染视频帧...');
    const webmBlob = await this._renderToWebM({
      width, height, bgColor, renderFrame, totalDuration, fps
    });

    if (!webmBlob || this._cancelled) return null;

    // 如果是 WebM 且没有音频，直接返回
    if (format === 'webm' && audioTracks.length === 0 && !bgm) {
      return webmBlob;
    }

    // Step 2: 用 ffmpeg 转码 + 混合音频
    onStatus('加载转码引擎...');
    const ffmpeg = await this._loadFFmpeg(onStatus);

    onStatus('转码中...');
    return await this._transcode(ffmpeg, webmBlob, {
      format, totalDuration, audioTracks, bgm, onStatus
    });
  }

  /**
   * 渲染画布动画为 WebM
   */
  async _renderToWebM({ width, height, bgColor, renderFrame, totalDuration, fps }) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const stream = canvas.captureStream(0);
    const videoTrack = stream.getVideoTracks()[0];

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 8_000_000,
    });

    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const totalFrames = Math.ceil(totalDuration * fps);
    const frameDuration = 1 / fps;

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        if (this._cancelled) { resolve(null); return; }
        resolve(new Blob(chunks, { type: mimeType }));
      };

      recorder.onerror = (e) => reject(e);
      recorder.start();

      const processFrame = async (frameIndex) => {
        if (this._cancelled) { recorder.stop(); return; }

        const currentTime = frameIndex * frameDuration;

        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, width, height);

        await renderFrame(canvas, ctx, currentTime);

        if (videoTrack.requestFrame) {
          videoTrack.requestFrame();
        }

        if (this._onProgress) {
          // 渲染阶段占总进度的 70%
          this._onProgress(0.7 * frameIndex / totalFrames);
        }

        if (frameIndex < totalFrames) {
          setTimeout(() => processFrame(frameIndex + 1), 0);
        } else {
          recorder.stop();
        }
      };

      processFrame(0);
    });
  }

  /**
   * 用 ffmpeg.wasm 转码并混合音频
   */
  async _transcode(ffmpeg, webmBlob, { format, totalDuration, audioTracks, bgm, onStatus }) {
    const webmData = new Uint8Array(await webmBlob.arrayBuffer());
    await ffmpeg.writeFile('input.webm', webmData);

    // 写入音频文件
    const audioInputs = [];

    if (bgm && bgm.base64) {
      const bgmData = this._base64ToUint8Array(bgm.base64);
      const ext = this._getExtFromBase64(bgm.base64);
      await ffmpeg.writeFile(`bgm.${ext}`, bgmData);
      audioInputs.push({ file: `bgm.${ext}`, type: 'bgm' });
    }

    for (let i = 0; i < audioTracks.length; i++) {
      const track = audioTracks[i];
      if (!track.base64) continue;
      const ext = this._getExtFromBase64(track.base64);
      await ffmpeg.writeFile(`narration_${i}.${ext}`, this._base64ToUint8Array(track.base64));
      audioInputs.push({
        file: `narration_${i}.${ext}`,
        startTime: track.startTime,
        type: 'narration'
      });
    }

    // 构建 ffmpeg 命令
    const outputFile = format === 'mp4' ? 'output.mp4' : 'output.webm';
    let args;

    if (audioInputs.length === 0) {
      // 无音频，直接转码
      if (format === 'mp4') {
        args = ['-i', 'input.webm', '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-pix_fmt', 'yuv420p', outputFile];
      } else {
        // WebM 已经有了，不需要转码
        if (this._onProgress) this._onProgress(1);
        return webmBlob;
      }
    } else {
      // 有音频，需要混合
      // 先用 ffmpeg 将所有配音合并为一个音轨（使用 amerge/amix）
      args = ['-i', 'input.webm'];

      // 添加所有音频输入
      for (const input of audioInputs) {
        args.push('-i', input.file);
      }

      // 构建 filter_complex
      const filterParts = [];
      let audioIdx = 1; // 0 是视频

      // BGM 处理
      let bgmLabel = null;
      for (const input of audioInputs) {
        if (input.type === 'bgm') {
          filterParts.push(`[${audioIdx}:a]aloop=loop=-1:size=2e+09,atrim=0:${totalDuration},volume=0.3[bgm]`);
          bgmLabel = '[bgm]';
          audioIdx++;
        }
      }

      // 配音处理 — 每段配音加 delay
      const narrationLabels = [];
      for (const input of audioInputs) {
        if (input.type === 'narration') {
          const delayMs = Math.round((input.startTime || 0) * 1000);
          const label = `nar${narrationLabels.length}`;
          filterParts.push(`[${audioIdx}:a]adelay=${delayMs}|${delayMs},apad[${label}]`);
          narrationLabels.push(`[${label}]`);
          audioIdx++;
        }
      }

      // 混合所有音轨
      const allLabels = [];
      if (bgmLabel) allLabels.push(bgmLabel);
      allLabels.push(...narrationLabels);

      if (allLabels.length > 0) {
        filterParts.push(`${allLabels.join('')}amix=inputs=${allLabels.length}:duration=first:dropout_transition=2[aout]`);
        args.push('-filter_complex', filterParts.join(';'));
        args.push('-map', '0:v', '-map', '[aout]');
      }

      if (format === 'mp4') {
        args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k');
      } else {
        args.push('-c:v', 'copy', '-c:a', 'libvorbis');
      }

      args.push('-t', String(totalDuration), '-shortest', outputFile);
    }

    onStatus('转码中（可能需要一会儿）...');

    // 监听进度
    ffmpeg.on('progress', ({ progress }) => {
      if (this._onProgress) {
        // 转码阶段占总进度的 30%（70%~100%）
        this._onProgress(0.7 + 0.3 * Math.min(1, progress));
      }
    });

    await ffmpeg.exec(args);

    const outputData = await ffmpeg.readFile(outputFile);
    const mimeType = format === 'mp4' ? 'video/mp4' : 'video/webm';
    const blob = new Blob([outputData.buffer], { type: mimeType });

    if (this._onProgress) this._onProgress(1);
    if (this._onComplete) this._onComplete(blob);

    // 清理
    await ffmpeg.deleteFile('input.webm').catch(() => {});
    await ffmpeg.deleteFile(outputFile).catch(() => {});
    for (const input of audioInputs) {
      await ffmpeg.deleteFile(input.file).catch(() => {});
    }

    return blob;
  }

  /**
   * 将 data:audio/xxx;base64,... 转为 Uint8Array
   */
  _base64ToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * 从 data URL 获取文件扩展名
   */
  _getExtFromBase64(dataUrl) {
    const match = dataUrl.match(/data:audio\/(\w+)/);
    if (match) {
      const type = match[1];
      if (type === 'mpeg') return 'mp3';
      return type;
    }
    return 'mp3';
  }

  /**
   * 将 SVG 元素渲染到 canvas
   */
  static async drawSVGToCanvas(ctx, svgElement, x, y, width, height) {
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgElement);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, x, y, width, height);
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      img.src = url;
    });
  }

  /**
   * 触发下载
   */
  static download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
