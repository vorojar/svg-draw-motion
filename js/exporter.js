/**
 * Exporter - 视频导出
 *
 * MP4: WebCodecs H.264 编码 + mp4-muxer 封装 + 音频混合
 * WebM: MediaRecorder 回退
 */
class Exporter {
  constructor() {
    this._onProgress = null;
    this._cancelled = false;
  }

  onProgress(cb) { this._onProgress = cb; }
  cancel() { this._cancelled = true; }

  static async supportsWebCodecs() {
    if (typeof VideoEncoder === 'undefined') return false;
    try {
      var s = await VideoEncoder.isConfigSupported({
        codec: 'avc1.42001f', width: 640, height: 480, bitrate: 1000000,
      });
      return s.supported;
    } catch (e) { return false; }
  }

  /**
   * 导出 MP4（视频 + 音频）
   * @param {Object} opts
   * @param {Function} opts.renderFrame - (ctx, w, h, time) => Promise
   * @param {Array} opts.audioTracks - [{ base64, startTime }]
   * @param {Object|null} opts.bgm - { base64 }
   */
  async exportMP4({ width, height, fps, totalFrames, totalDuration, renderFrame, onStatus, audioTracks, bgm }) {
    onStatus('初始化编码器...');

    var hasAudio = (audioTracks && audioTracks.length > 0) || bgm;
    var muxerConfig = {
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: 'avc', width: width, height: height },
      fastStart: 'in-memory',
    };

    // 如果有音频，添加音频轨道配置
    if (hasAudio) {
      muxerConfig.audio = { codec: 'aac', numberOfChannels: 2, sampleRate: 44100 };
    }

    var muxer = new Mp4Muxer.Muxer(muxerConfig);

    // 视频编码器
    var videoEncoder = new VideoEncoder({
      output: function(chunk, meta) { muxer.addVideoChunk(chunk, meta); },
      error: function(e) { console.error('VideoEncoder error:', e); },
    });
    videoEncoder.configure({
      codec: 'avc1.42001f', width: width, height: height,
      bitrate: 5000000, framerate: fps,
    });

    // 渲染视频帧
    var canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext('2d');

    onStatus('渲染视频帧...');
    for (var i = 0; i <= totalFrames; i++) {
      if (this._cancelled) break;
      await renderFrame(ctx, width, height, i / fps);
      var frame = new VideoFrame(canvas, {
        timestamp: (i / fps) * 1000000,
        duration: (1 / fps) * 1000000,
      });
      videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      if (this._onProgress) this._onProgress(0.7 * i / totalFrames);
      if (i % 15 === 0) {
        onStatus('渲染视频帧 ' + i + '/' + totalFrames);
        await new Promise(function(r) { setTimeout(r, 0); });
      }
    }
    await videoEncoder.flush();
    videoEncoder.close();

    // 混合音频
    if (hasAudio) {
      onStatus('混合音频...');
      try {
        var mixedBuffer = await this._mixAudio(totalDuration, audioTracks || [], bgm);
        if (mixedBuffer) {
          await this._encodeAudio(muxer, mixedBuffer, 44100);
        }
      } catch (e) {
        console.warn('音频混合失败，导出无声视频:', e);
      }
    }

    if (this._onProgress) this._onProgress(1);
    onStatus('封装 MP4...');
    muxer.finalize();

    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  }

  /**
   * 混合所有音频为一个 AudioBuffer
   */
  async _mixAudio(totalDuration, audioTracks, bgm) {
    var sampleRate = 44100;
    var totalSamples = Math.ceil(totalDuration * sampleRate);
    var offCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

    // 解码并调度所有音频
    var decodePromises = [];

    if (bgm && bgm.base64) {
      decodePromises.push(this._scheduleAudio(offCtx, bgm.base64, 0, 0.3, true, totalDuration));
    }

    for (var i = 0; i < audioTracks.length; i++) {
      var track = audioTracks[i];
      if (track.base64) {
        decodePromises.push(this._scheduleAudio(offCtx, track.base64, track.startTime || 0, 1.0, false, totalDuration));
      }
    }

    if (decodePromises.length === 0) return null;

    await Promise.all(decodePromises);
    return await offCtx.startRendering();
  }

  /**
   * 解码一个音频并调度到 OfflineAudioContext
   */
  async _scheduleAudio(offCtx, base64, startTime, volume, loop, totalDuration) {
    try {
      var response = await fetch(base64);
      var arrayBuffer = await response.arrayBuffer();
      var audioBuffer = await offCtx.decodeAudioData(arrayBuffer);

      var source = offCtx.createBufferSource();
      source.buffer = audioBuffer;

      var gainNode = offCtx.createGain();
      gainNode.gain.value = volume;

      source.connect(gainNode);
      gainNode.connect(offCtx.destination);

      if (loop) {
        source.loop = true;
        source.loopEnd = audioBuffer.duration;
      }

      source.start(startTime);
      if (!loop) {
        source.stop(Math.min(startTime + audioBuffer.duration, totalDuration));
      } else {
        source.stop(totalDuration);
      }
    } catch (e) {
      console.warn('音频解码失败:', e);
    }
  }

  /**
   * 将 AudioBuffer 编码为 AAC 并添加到 muxer
   */
  async _encodeAudio(muxer, audioBuffer, sampleRate) {
    // 检查 AudioEncoder 是否可用
    if (typeof AudioEncoder === 'undefined') {
      console.warn('AudioEncoder 不可用，跳过音频');
      return;
    }

    var audioEncoder = new AudioEncoder({
      output: function(chunk, meta) { muxer.addAudioChunk(chunk, meta); },
      error: function(e) { console.error('AudioEncoder error:', e); },
    });

    audioEncoder.configure({
      codec: 'mp4a.40.2', // AAC-LC
      numberOfChannels: audioBuffer.numberOfChannels,
      sampleRate: sampleRate,
      bitrate: 128000,
    });

    // 将 AudioBuffer 转为 AudioData 并编码
    var numChannels = audioBuffer.numberOfChannels;
    var numFrames = audioBuffer.length;
    var chunkSize = sampleRate; // 每次编码 1 秒

    for (var offset = 0; offset < numFrames; offset += chunkSize) {
      var length = Math.min(chunkSize, numFrames - offset);

      // 交错采样数据
      var interleavedData = new Float32Array(length * numChannels);
      for (var ch = 0; ch < numChannels; ch++) {
        var channelData = audioBuffer.getChannelData(ch);
        for (var s = 0; s < length; s++) {
          interleavedData[s * numChannels + ch] = channelData[offset + s];
        }
      }

      var audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: sampleRate,
        numberOfFrames: length,
        numberOfChannels: numChannels,
        timestamp: (offset / sampleRate) * 1000000,
        data: this._deinterleaveToPlanes(interleavedData, numChannels, length),
      });

      audioEncoder.encode(audioData);
      audioData.close();
    }

    await audioEncoder.flush();
    audioEncoder.close();
  }

  /**
   * 将交错数据转为平面数据（AudioData 需要 planar 格式）
   */
  _deinterleaveToPlanes(interleaved, numChannels, numFrames) {
    var planar = new Float32Array(numChannels * numFrames);
    for (var ch = 0; ch < numChannels; ch++) {
      for (var s = 0; s < numFrames; s++) {
        planar[ch * numFrames + s] = interleaved[s * numChannels + ch];
      }
    }
    return planar;
  }

  /**
   * WebM 回退导出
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
      recorder.onstop = function() { resolve(new Blob(chunks, { type: mimeType })); };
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

  static download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
  }
}
