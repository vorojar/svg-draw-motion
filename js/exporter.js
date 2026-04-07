/**
 * Exporter - 将画布动画导出为 MP4 视频
 *
 * 使用 canvas 逐帧渲染 + MediaRecorder 编码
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
   * 导出视频
   * @param {Object} options
   * @param {number} options.width - 视频宽度
   * @param {number} options.height - 视频高度
   * @param {string} options.bgColor - 背景颜色
   * @param {Function} options.renderFrame - (canvas, ctx, globalTime) => Promise<void>
   * @param {number} options.totalDuration - 总时长（秒）
   * @param {number} options.fps - 帧率
   */
  async export({ width, height, bgColor, renderFrame, totalDuration, fps = 30 }) {
    this._cancelled = false;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // 用 MediaRecorder 录制 canvas stream
    const stream = canvas.captureStream(0); // 手动控制帧
    const videoTrack = stream.getVideoTracks()[0];

    // 尝试用 webm，大多数浏览器支持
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
        if (this._cancelled) {
          resolve(null);
          return;
        }
        const blob = new Blob(chunks, { type: mimeType });
        if (this._onComplete) this._onComplete(blob);
        resolve(blob);
      };

      recorder.onerror = (e) => reject(e);
      recorder.start();

      const processFrame = async (frameIndex) => {
        if (this._cancelled) {
          recorder.stop();
          return;
        }

        const currentTime = frameIndex * frameDuration;

        // 清空画布
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, width, height);

        // 委托外部渲染
        await renderFrame(canvas, ctx, currentTime);

        // 请求新帧
        if (videoTrack.requestFrame) {
          videoTrack.requestFrame();
        }

        if (this._onProgress) {
          this._onProgress(frameIndex / totalFrames);
        }

        if (frameIndex < totalFrames) {
          // 用 setTimeout 避免阻塞 UI
          setTimeout(() => processFrame(frameIndex + 1), 0);
        } else {
          recorder.stop();
        }
      };

      processFrame(0);
    });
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
  static download(blob, filename = 'svg-draw-motion.webm') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
