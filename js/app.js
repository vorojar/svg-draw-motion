/**
 * App - 主控制器，连接 UI 与动画引擎
 */
(function () {
  const container = document.getElementById('svg-container');
  const penTip = document.getElementById('pen-tip');
  const btnReplay = document.getElementById('btn-replay');
  const btnImport = document.getElementById('btn-import');
  const fileInput = document.getElementById('file-input');
  const statusText = document.getElementById('status-text');
  const contentLabel = document.getElementById('content-label');
  const speedSlider = document.getElementById('speed-slider');
  const speedValue = document.getElementById('speed-value');
  const progressSlider = document.getElementById('progress-slider');
  const progressValue = document.getElementById('progress-value');

  const animator = new Animator(container, penTip);

  // ---- 回调绑定 ----
  animator.onProgress((p) => {
    const pct = Math.round(p * 100);
    progressSlider.value = pct;
    progressValue.textContent = pct + '%';
    updateSliderTrack(progressSlider);
  });

  animator.onComplete(() => {
    statusText.textContent = '已完成，可重新播放';
  });

  animator.onStatusChange((text) => {
    statusText.textContent = text;
  });

  // ---- 按钮事件 ----
  btnReplay.addEventListener('click', () => {
    animator.replay();
  });

  btnImport.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = SVGParser.parse(ev.target.result);
        animator.load(parsed);
        contentLabel.textContent = file.name;
        statusText.textContent = '已加载，准备播放';
        // 自动开始播放
        setTimeout(() => animator.play(), 300);
      } catch (err) {
        statusText.textContent = '解析失败: ' + err.message;
      }
    };
    reader.readAsText(file);
    // 清空以便重复导入同一文件
    fileInput.value = '';
  });

  // ---- 滑块事件 ----
  speedSlider.addEventListener('input', () => {
    const val = parseFloat(speedSlider.value);
    animator.setSpeed(val);
    speedValue.textContent = val.toFixed(2) + 'x';
    updateSliderTrack(speedSlider);
  });

  let isSeeking = false;

  progressSlider.addEventListener('mousedown', () => { isSeeking = true; });
  progressSlider.addEventListener('touchstart', () => { isSeeking = true; });

  progressSlider.addEventListener('input', () => {
    if (!isSeeking) return;
    const val = parseFloat(progressSlider.value) / 100;
    animator.seekTo(val);
    progressValue.textContent = Math.round(val * 100) + '%';
    updateSliderTrack(progressSlider);
  });

  progressSlider.addEventListener('mouseup', () => { isSeeking = false; });
  progressSlider.addEventListener('touchend', () => { isSeeking = false; });

  // ---- 滑块轨道颜色 ----
  function updateSliderTrack(slider) {
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    const val = parseFloat(slider.value);
    const pct = ((val - min) / (max - min)) * 100;
    slider.style.setProperty('--progress', pct + '%');
  }

  // 初始化滑块轨道
  updateSliderTrack(speedSlider);
  updateSliderTrack(progressSlider);

  // ---- 加载内置 Demo ----
  async function loadDemo() {
    try {
      statusText.textContent = '加载内置示例...';
      const resp = await fetch('assets/demo.svg');
      const svgText = await resp.text();
      const parsed = SVGParser.parse(svgText);
      animator.load(parsed);
      contentLabel.textContent = '内置示例';
      // 延迟一下再播放，让布局稳定
      setTimeout(() => animator.play(), 500);
    } catch (err) {
      statusText.textContent = '加载失败: ' + err.message;
    }
  }

  loadDemo();
})();
