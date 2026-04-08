/**
 * Exporter - 视频导出
 *
 * MP4: WebCodecs (硬件 H.264 编码) + mp4-muxer
 * WebM: MediaRecorder (浏览器原生)
 *
 * 渲染方式：Canvas 2D 手动绘制（避免 foreignObject tainted canvas 问题）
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
      var support = await VideoEncoder.isConfigSupported({
        codec: 'avc1.42001f', width: 640, height: 480, bitrate: 1000000,
      });
      return support.supported;
    } catch (e) { return false; }
  }

  /**
   * 导出为 MP4（WebCodecs + mp4-muxer）
   */
  async exportMP4({ width, height, fps, totalFrames, renderFrame, onStatus }) {
    onStatus('初始化编码器...');

    var target = new Mp4Muxer.ArrayBufferTarget();
    var muxer = new Mp4Muxer.Muxer({
      target: target,
      video: { codec: 'avc', width: width, height: height },
      fastStart: 'in-memory',
    });

    var encoder = new VideoEncoder({
      output: function(chunk, meta) { muxer.addVideoChunk(chunk, meta); },
      error: function(e) { console.error('VideoEncoder error:', e); },
    });

    encoder.configure({
      codec: 'avc1.42001f',
      width: width,
      height: height,
      bitrate: 5000000,
      framerate: fps,
    });

    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');

    onStatus('渲染帧...');

    for (var i = 0; i <= totalFrames; i++) {
      if (this._cancelled) break;

      await renderFrame(ctx, width, height, i / fps);

      var frame = new VideoFrame(canvas, {
        timestamp: (i / fps) * 1000000,
        duration: (1 / fps) * 1000000,
      });

      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();

      if (this._onProgress) this._onProgress(i / totalFrames);

      if (i % 10 === 0) {
        onStatus('渲染帧 ' + i + '/' + totalFrames);
        await new Promise(function(r) { setTimeout(r, 0); });
      }
    }

    onStatus('完成编码...');
    await encoder.flush();
    encoder.close();
    muxer.finalize();

    var blob = new Blob([target.buffer], { type: 'video/mp4' });
    if (this._onProgress) this._onProgress(1);
    return blob;
  }

  /**
   * 导出为 WebM（MediaRecorder）
   */
  async exportWebM({ width, height, fps, totalFrames, renderFrame, onStatus }) {
    onStatus('渲染帧...');

    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');

    var stream = canvas.captureStream(0);
    var videoTrack = stream.getVideoTracks()[0];
    var mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9' : 'video/webm';

    var recorder = new MediaRecorder(stream, { mimeType: mimeType, videoBitsPerSecond: 8000000 });
    var chunks = [];
    recorder.ondataavailable = function(e) { if (e.data.size > 0) chunks.push(e.data); };

    var self = this;

    return new Promise(function(resolve, reject) {
      recorder.onstop = function() {
        resolve(new Blob(chunks, { type: mimeType }));
      };
      recorder.onerror = reject;
      recorder.start();

      var i = 0;
      var next = async function() {
        if (i > totalFrames || self._cancelled) { recorder.stop(); return; }

        await renderFrame(ctx, width, height, i / fps);
        if (videoTrack.requestFrame) videoTrack.requestFrame();

        if (self._onProgress) self._onProgress(i / totalFrames);
        if (i % 10 === 0) onStatus('渲染帧 ' + i + '/' + totalFrames);

        i++;
        setTimeout(next, 0);
      };
      next();
    });
  }

  /**
   * 将 SVG 字符串渲染为 Image 对象（缓存）
   */
  static svgToImage(svgString, w, h) {
    return new Promise(function(resolve) {
      // 确保 SVG 有正确的 width/height
      var parser = new DOMParser();
      var doc = parser.parseFromString(svgString, 'image/svg+xml');
      var svg = doc.querySelector('svg');
      if (!svg) { resolve(null); return; }

      // 设置尺寸确保正确缩放
      if (!svg.getAttribute('width')) svg.setAttribute('width', w);
      if (!svg.getAttribute('height')) svg.setAttribute('height', h);

      var serializer = new XMLSerializer();
      var str = serializer.serializeToString(svg);
      // 用 data URI 避免 blob URL 的 tainted canvas 问题
      var dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);

      var img = new Image();
      img.onload = function() { resolve(img); };
      img.onerror = function() { resolve(null); };
      img.src = dataUrl;
    });
  }

  static download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
  }
}
