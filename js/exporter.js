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
  }

  onProgress(cb) { this._onProgress = cb; }
  onComplete(cb) { this._onComplete = cb; }

  cancel() { this._cancelled = true; }

  /**
   * 加载 ffmpeg.wasm
   * 通过 fetch + Blob URL 绕过所有跨域限制
   */
  async _loadFFmpeg(onStatus) {
    // 每次都创建新实例，避免缓存的 Worker 状态异常
    if (Exporter._ffmpegInstance) {
      try {
        Exporter._ffmpegInstance.terminate();
      } catch(e) {}
      Exporter._ffmpegInstance = null;
    }

    onStatus('正在加载 ffmpeg.wasm（首次约需 30s）...');

    // 1. 加载 @ffmpeg/util（用于 toBlobURL）
    const utilURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js';
    const { toBlobURL } = await import(/* webpackIgnore: true */ utilURL);

    // 2. 从本地加载 ffmpeg UMD 版本（js/ffmpeg.js + js/814.ffmpeg.js）
    // 本地加载确保 Worker chunk 也从同源获取，避免跨域问题
    onStatus('加载 ffmpeg 库...');

    if (!window.FFmpegWASM) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'js/ffmpeg.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('无法加载 js/ffmpeg.js'));
        document.head.appendChild(script);
      });
    }

    const { FFmpeg } = FFmpegWASM; // UMD 导出到全局变量
    const ffmpeg = new FFmpeg();

    onStatus('下载 ffmpeg 核心...');

    const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd';
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
    });

    Exporter._ffmpegInstance = ffmpeg;
    onStatus('ffmpeg 加载完成');
    return ffmpeg;
  }

  /**
   * 导出视频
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
      if (this._onProgress) this._onProgress(1);
      if (this._onComplete) this._onComplete(webmBlob);
      return webmBlob;
    }

    // Step 2: 用 ffmpeg 转码 + 混合音频
    try {
      const ffmpeg = await this._loadFFmpeg(onStatus);
      onStatus('转码中...');
      return await this._transcode(ffmpeg, webmBlob, {
        format, totalDuration, audioTracks, bgm, onStatus
      });
    } catch (err) {
      console.warn('ffmpeg 加载失败，回退到 WebM:', err);
      // 如果 ffmpeg 加载失败，回退到 WebM 导出
      if (format === 'mp4') {
        onStatus('MP4 转码不可用，已回退为 WebM 格式');
      }
      if (this._onProgress) this._onProgress(1);
      if (this._onComplete) this._onComplete(webmBlob);
      return webmBlob;
    }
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

    const audioInputs = [];

    if (bgm && bgm.base64) {
      const bgmData = this._base64ToUint8Array(bgm.base64);
      const ext = this._getExtFromBase64(bgm.base64);
      await ffmpeg.writeFile('bgm.' + ext, bgmData);
      audioInputs.push({ file: 'bgm.' + ext, type: 'bgm' });
    }

    for (let i = 0; i < audioTracks.length; i++) {
      const track = audioTracks[i];
      if (!track.base64) continue;
      const ext = this._getExtFromBase64(track.base64);
      await ffmpeg.writeFile('narration_' + i + '.' + ext, this._base64ToUint8Array(track.base64));
      audioInputs.push({
        file: 'narration_' + i + '.' + ext,
        startTime: track.startTime,
        type: 'narration'
      });
    }

    const outputFile = format === 'mp4' ? 'output.mp4' : 'output.webm';
    let args;

    if (audioInputs.length === 0) {
      if (format === 'mp4') {
        args = ['-i', 'input.webm', '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-pix_fmt', 'yuv420p', outputFile];
      } else {
        if (this._onProgress) this._onProgress(1);
        return webmBlob;
      }
    } else {
      args = ['-i', 'input.webm'];

      for (const input of audioInputs) {
        args.push('-i', input.file);
      }

      const filterParts = [];
      let audioIdx = 1;
      let bgmLabel = null;

      for (const input of audioInputs) {
        if (input.type === 'bgm') {
          filterParts.push('[' + audioIdx + ':a]aloop=loop=-1:size=2e+09,atrim=0:' + totalDuration + ',volume=0.3[bgm]');
          bgmLabel = '[bgm]';
          audioIdx++;
        }
      }

      const narrationLabels = [];
      for (const input of audioInputs) {
        if (input.type === 'narration') {
          const delayMs = Math.round((input.startTime || 0) * 1000);
          const label = 'nar' + narrationLabels.length;
          filterParts.push('[' + audioIdx + ':a]adelay=' + delayMs + '|' + delayMs + ',apad[' + label + ']');
          narrationLabels.push('[' + label + ']');
          audioIdx++;
        }
      }

      const allLabels = [];
      if (bgmLabel) allLabels.push(bgmLabel);
      allLabels.push.apply(allLabels, narrationLabels);

      if (allLabels.length > 0) {
        filterParts.push(allLabels.join('') + 'amix=inputs=' + allLabels.length + ':duration=first:dropout_transition=2[aout]');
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

    ffmpeg.on('progress', ({ progress }) => {
      if (this._onProgress) {
        this._onProgress(0.7 + 0.3 * Math.min(1, progress));
      }
    });

    await ffmpeg.exec(args);

    const outputData = await ffmpeg.readFile(outputFile);
    const mimeType = format === 'mp4' ? 'video/mp4' : 'video/webm';
    const blob = new Blob([outputData.buffer], { type: mimeType });

    if (this._onProgress) this._onProgress(1);
    if (this._onComplete) this._onComplete(blob);

    await ffmpeg.deleteFile('input.webm').catch(function(){});
    await ffmpeg.deleteFile(outputFile).catch(function(){});
    for (const input of audioInputs) {
      await ffmpeg.deleteFile(input.file).catch(function(){});
    }

    return blob;
  }

  _base64ToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  _getExtFromBase64(dataUrl) {
    const match = dataUrl.match(/data:audio\/(\w+)/);
    if (match) {
      const type = match[1];
      if (type === 'mpeg') return 'mp3';
      return type;
    }
    return 'mp3';
  }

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

  static download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

// 静态缓存 ffmpeg 实例
Exporter._ffmpegInstance = null;
