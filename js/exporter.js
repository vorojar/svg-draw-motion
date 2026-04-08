/**
 * Exporter - 视频导出
 *
 * MP4: WebCodecs (硬件 H.264 编码) + mp4-muxer
 * WebM: MediaRecorder (浏览器原生)
 *
 * 两种方案都基于逐帧驱动预览 DOM + foreignObject 截图
 */
class Exporter {
  constructor() {
    this._onProgress = null;
    this._cancelled = false;
  }

  onProgress(cb) { this._onProgress = cb; }
  cancel() { this._cancelled = true; }

  /**
   * 检测浏览器是否支持 WebCodecs H.264 编码
   */
  static async supportsWebCodecs() {
    if (typeof VideoEncoder === 'undefined') return false;
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: 'avc1.42001f',
        width: 640,
        height: 480,
        bitrate: 1_000_000,
      });
      return support.supported;
    } catch (e) {
      return false;
    }
  }

  /**
   * 导出为 MP4（WebCodecs + mp4-muxer）
   */
  async exportMP4({ width, height, fps, totalFrames, renderFrame, onStatus }) {
    onStatus('初始化编码器...');

    const target = new Mp4Muxer.ArrayBufferTarget();
    const muxer = new Mp4Muxer.Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
      },
      fastStart: 'in-memory',
    });

    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => console.error('VideoEncoder error:', e),
    });

    encoder.configure({
      codec: 'avc1.42001f',
      width,
      height,
      bitrate: 5_000_000,
      framerate: fps,
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    onStatus('渲染帧...');

    for (let i = 0; i <= totalFrames; i++) {
      if (this._cancelled) break;

      await renderFrame(canvas, i);

      const frame = new VideoFrame(canvas, {
        timestamp: (i / fps) * 1_000_000, // 微秒
        duration: (1 / fps) * 1_000_000,
      });

      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();

      if (this._onProgress) {
        this._onProgress(i / totalFrames);
      }

      // 每 10 帧让出主线程
      if (i % 10 === 0) {
        onStatus('渲染帧 ' + i + '/' + totalFrames);
        await new Promise(r => setTimeout(r, 0));
      }
    }

    onStatus('完成编码...');
    await encoder.flush();
    encoder.close();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    if (this._onProgress) this._onProgress(1);
    return blob;
  }

  /**
   * 导出为 WebM（MediaRecorder 方案）
   */
  async exportWebM({ width, height, fps, totalFrames, renderFrame, onStatus }) {
    onStatus('渲染帧...');

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const stream = canvas.captureStream(0);
    const videoTrack = stream.getVideoTracks()[0];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9' : 'video/webm';

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        if (this._onProgress) this._onProgress(1);
        resolve(blob);
      };
      recorder.onerror = reject;
      recorder.start();

      let i = 0;
      const next = async () => {
        if (i > totalFrames || this._cancelled) {
          recorder.stop();
          return;
        }

        await renderFrame(canvas, i);
        if (videoTrack.requestFrame) videoTrack.requestFrame();

        if (this._onProgress) this._onProgress(i / totalFrames);
        if (i % 10 === 0) onStatus('渲染帧 ' + i + '/' + totalFrames);

        i++;
        setTimeout(next, 0);
      };
      next();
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
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
