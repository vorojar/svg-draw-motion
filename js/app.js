/**
 * App - 主控制器
 * 连接 Timeline、Animator、Exporter 和 UI
 */
(function () {
  // ---- DOM ----
  const svgContainer = document.getElementById('svg-container');
  const textOverlay = document.getElementById('text-overlay');
  const penTip = document.getElementById('pen-tip');
  const transitionOverlay = document.getElementById('transition-overlay');
  const previewCanvas = document.getElementById('preview-canvas');
  const timelineTrack = document.getElementById('timeline-track');
  const panelBody = document.getElementById('panel-body');
  const sceneIndicator = document.getElementById('scene-indicator');
  const progressBar = document.getElementById('progress-bar');
  const progressTime = document.getElementById('progress-time');
  const globalStatus = document.getElementById('global-status');
  const fileInput = document.getElementById('file-input');
  const speedSlider = document.getElementById('speed-slider');
  const speedValue = document.getElementById('speed-value');

  // ---- State ----
  const timeline = new Timeline();
  const animator = new Animator(svgContainer, penTip);
  const audioManager = new AudioManager();
  const history = new History();
  let isPlaying = false;
  let playStartTime = 0;
  let playAnimId = null;
  let speed = 1;
  let activeSceneIndex = -1;
  let isRestoring = false;

  const btnUndo = document.getElementById('btn-undo');
  const btnRedo = document.getElementById('btn-redo');

  // ---- Undo/Redo ----
  function updateUndoRedoButtons() {
    btnUndo.disabled = !history.canUndo();
    btnRedo.disabled = !history.canRedo();
  }

  function restoreFromSnapshot(scenes) {
    isRestoring = true;
    timeline.scenes = JSON.parse(JSON.stringify(scenes));
    if (timeline.currentIndex >= timeline.scenes.length) {
      timeline.currentIndex = Math.max(0, timeline.scenes.length - 1);
    }
    renderTimeline();
    renderScenePanel();
    if (!isPlaying) previewCurrentScene();
    updateUndoRedoButtons();
    isRestoring = false;
  }

  function performUndo() {
    const scenes = history.undo();
    if (scenes) restoreFromSnapshot(scenes);
  }

  function performRedo() {
    const scenes = history.redo();
    if (scenes) restoreFromSnapshot(scenes);
  }

  btnUndo.addEventListener('click', performUndo);
  btnRedo.addEventListener('click', performRedo);

  // 键盘快捷键
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      performUndo();
    } else if (mod && e.key === 'z' && e.shiftKey) {
      e.preventDefault();
      performRedo();
    }
  });

  // ---- Timeline Events ----
  timeline.onChange(() => {
    renderTimeline();
    renderScenePanel();
    if (!isPlaying) previewCurrentScene();
    if (!isRestoring) {
      history.push(timeline.scenes);
      updateUndoRedoButtons();
    }
  });

  // ---- Button Events ----
  document.getElementById('btn-play-all').addEventListener('click', () => {
    if (timeline.scenes.length === 0) return;
    playAll();
  });

  document.getElementById('btn-stop').addEventListener('click', stopPlayback);

  document.getElementById('btn-add-scene').addEventListener('click', () => {
    fileInput.click();
  });

  document.getElementById('btn-add-text-scene').addEventListener('click', () => {
    timeline.addTextScene();
  });

  fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          // 测试解析有效性
          SVGParser.parse(ev.target.result);
          timeline.addSVGScene(ev.target.result, file.name.replace('.svg', ''));
        } catch (err) {
          globalStatus.textContent = '解析失败: ' + err.message;
        }
      };
      reader.readAsText(file);
    });
    fileInput.value = '';
  });

  // ---- 项目保存/打开 ----
  const projectInput = document.getElementById('project-input');

  document.getElementById('btn-save').addEventListener('click', () => {
    ProjectManager.save(timeline);
  });

  document.getElementById('btn-open').addEventListener('click', () => {
    projectInput.click();
  });

  projectInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    ProjectManager.load(file, timeline).then(() => {
      timeline._emit();
      // 加载项目后重置历史并记录初始状态
      history.stack = [];
      history.index = -1;
      history.push(timeline.scenes);
      updateUndoRedoButtons();
      globalStatus.textContent = '项目已加载';
    }).catch(err => {
      globalStatus.textContent = '加载失败: ' + err.message;
    });
    projectInput.value = '';
  });

  speedSlider.addEventListener('input', () => {
    speed = parseFloat(speedSlider.value);
    speedValue.textContent = speed.toFixed(1) + 'x';
    animator.setSpeed(speed);
  });


  // ---- BGM Button ----
  const bgmInput = document.getElementById('bgm-input');
  const btnBgm = document.getElementById('btn-bgm');

  btnBgm.addEventListener('click', () => {
    if (audioManager.getBGMData()) {
      // 已有 BGM，点击可移除或更换
      if (confirm('已设置背景音乐: ' + audioManager.getBGMData().name + '\n\n点击「确定」更换，点击「取消」移除')) {
        bgmInput.click();
      } else {
        audioManager.setBGM(null);
        btnBgm.textContent = '♪ 背景音乐';
        globalStatus.textContent = '已移除背景音乐';
      }
    } else {
      bgmInput.click();
    }
  });

  bgmInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = await audioManager.loadAudioFile(file);
      audioManager.setBGM(data);
      btnBgm.textContent = '♪ ' + data.name;
      globalStatus.textContent = '已设置背景音乐: ' + data.name;
    } catch (err) {
      globalStatus.textContent = '音频加载失败: ' + err.message;
    }
    bgmInput.value = '';
  });

  // Export button
  document.getElementById('btn-export').addEventListener('click', () => {
    if (timeline.scenes.length === 0) {
      globalStatus.textContent = '请先添加场景';
      return;
    }
    document.getElementById('export-modal').hidden = false;
  });

  document.getElementById('btn-export-cancel').addEventListener('click', () => {
    document.getElementById('export-modal').hidden = true;
  });

  document.getElementById('btn-export-start').addEventListener('click', startExport);

  // ---- Progress bar click to seek ----
  document.querySelector('.progress-bar-wrap').addEventListener('click', (e) => {
    if (timeline.scenes.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const targetTime = ratio * timeline.totalDuration;
    if (isPlaying) {
      playStartTime = performance.now() - (targetTime * 1000 / speed);
    } else {
      seekToGlobalTime(targetTime);
    }
  });

  // ---- Render Timeline Track ----
  function renderTimeline() {
    timelineTrack.innerHTML = '';
    timeline.scenes.forEach((scene, idx) => {
      const card = document.createElement('div');
      card.className = 'scene-card' + (idx === timeline.currentIndex ? ' active' : '');
      card.innerHTML = `
        <div class="scene-card-preview" style="background:${scene.bgColor}">
          ${scene.type === 'svg'
            ? '<div class="card-svg-thumb"></div>'
            : `<div class="card-text-preview">${scene.title || '文字场景'}</div>`
          }
        </div>
        <div class="scene-card-info">
          <span class="scene-card-name">${scene.name}</span>
          ${scene.audio ? '<span class="scene-card-audio">♪</span>' : ''}
          <span class="scene-card-duration">${scene.duration}s</span>
        </div>
        <div class="scene-card-actions">
          <button class="card-btn" data-action="left">◀</button>
          <button class="card-btn" data-action="right">▶</button>
          <button class="card-btn del" data-action="delete">✕</button>
        </div>
      `;

      // SVG 缩略图
      if (scene.type === 'svg') {
        const thumb = card.querySelector('.card-svg-thumb');
        try {
          const parser = new DOMParser();
          const doc = parser.parseFromString(scene.svgString, 'image/svg+xml');
          const svg = doc.querySelector('svg');
          if (svg) {
            svg.style.maxHeight = '44px';
            svg.style.maxWidth = '90%';
            thumb.appendChild(document.importNode(svg, true));
          }
        } catch (e) { /* ignore */ }
      }

      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-btn')) return;
        timeline.selectScene(scene.id);
      });

      card.querySelectorAll('.card-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const action = btn.dataset.action;
          if (action === 'left') timeline.moveScene(scene.id, -1);
          else if (action === 'right') timeline.moveScene(scene.id, 1);
          else if (action === 'delete') timeline.removeScene(scene.id);
        });
      });

      timelineTrack.appendChild(card);
    });
  }

  // ---- Render Scene Property Panel ----
  function renderScenePanel() {
    const scene = timeline.currentScene;
    sceneIndicator.textContent = scene
      ? `${timeline.currentIndex + 1} / ${timeline.scenes.length}`
      : '无场景';

    if (!scene) {
      panelBody.innerHTML = '<div class="empty-hint"><p>点击下方「+ 添加场景」开始</p></div>';
      return;
    }

    panelBody.innerHTML = `
      <div class="scene-form">
        <div class="form-group">
          <label>场景名称</label>
          <input type="text" id="prop-name" value="${scene.name}">
        </div>
        <div class="form-group">
          <label>时长（秒）</label>
          <input type="number" id="prop-duration" value="${scene.duration}" min="1" max="60" step="0.5">
        </div>
        <div class="form-group">
          <label>标题文字</label>
          <input type="text" id="prop-title" value="${scene.title}" placeholder="留空则不显示">
        </div>
        <div class="form-group">
          <label>副标题</label>
          <input type="text" id="prop-subtitle" value="${scene.subtitle}" placeholder="留空则不显示">
        </div>
        <div class="form-group">
          <label>标题颜色</label>
          <div class="color-input-wrap">
            <input type="color" id="prop-title-color" value="${scene.titleColor}">
            <input type="text" id="prop-title-color-text" value="${scene.titleColor}">
          </div>
        </div>
        <div class="form-group">
          <label>副标题颜色</label>
          <div class="color-input-wrap">
            <input type="color" id="prop-sub-color" value="${scene.subtitleColor}">
            <input type="text" id="prop-sub-color-text" value="${scene.subtitleColor}">
          </div>
        </div>
        <div class="form-group">
          <label>文字出现时机 (0~1)</label>
          <input type="range" id="prop-text-delay" min="0" max="1" step="0.05" value="${scene.textDelay}">
        </div>
        <div class="form-group">
          <label>背景颜色</label>
          <div class="color-input-wrap">
            <input type="color" id="prop-bg" value="${scene.bgColor}">
            <input type="text" id="prop-bg-text" value="${scene.bgColor}">
          </div>
        </div>
        <div class="form-group">
          <label>转场效果</label>
          <select id="prop-transition">
            <option value="fade" ${scene.transition === 'fade' ? 'selected' : ''}>淡入淡出</option>
            <option value="none" ${scene.transition === 'none' ? 'selected' : ''}>无</option>
          </select>
        </div>
        <div class="form-group">
          <label>场景配音</label>
          <div class="audio-control">
            <span id="audio-name">${scene.audio ? scene.audio.name : '无'}</span>
            <button class="btn-small" id="btn-scene-audio">选择音频</button>
            ${scene.audio ? '<button class="btn-small danger" id="btn-remove-audio">移除</button>' : ''}
          </div>
          <input type="file" id="scene-audio-input" accept="audio/*" hidden>
        </div>
        ${scene.type === 'svg' ? `
        <div class="form-group">
          <label>替换 SVG</label>
          <button class="btn-small" id="btn-replace-svg">选择文件</button>
          <input type="file" id="replace-svg-input" accept=".svg" hidden>
        </div>
        ` : ''}
      </div>
    `;

    // Bind property change events
    const bind = (id, prop, transform) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        const val = transform ? transform(el.value) : el.value;
        timeline.updateScene(scene.id, { [prop]: val });
      });
      el.addEventListener('input', () => {
        const val = transform ? transform(el.value) : el.value;
        timeline.updateScene(scene.id, { [prop]: val });
      });
    };

    bind('prop-name', 'name');
    bind('prop-duration', 'duration', v => Math.max(1, parseFloat(v) || 4));
    bind('prop-title', 'title');
    bind('prop-subtitle', 'subtitle');
    bind('prop-title-color', 'titleColor');
    bind('prop-title-color-text', 'titleColor');
    bind('prop-sub-color', 'subtitleColor');
    bind('prop-sub-color-text', 'subtitleColor');
    bind('prop-text-delay', 'textDelay', parseFloat);
    bind('prop-bg', 'bgColor');
    bind('prop-bg-text', 'bgColor');
    bind('prop-transition', 'transition');

    // Sync color picker and text
    const syncColor = (pickerId, textId) => {
      const picker = document.getElementById(pickerId);
      const text = document.getElementById(textId);
      if (!picker || !text) return;
      picker.addEventListener('input', () => { text.value = picker.value; });
      text.addEventListener('input', () => { picker.value = text.value; });
    };
    syncColor('prop-title-color', 'prop-title-color-text');
    syncColor('prop-sub-color', 'prop-sub-color-text');
    syncColor('prop-bg', 'prop-bg-text');

    // Replace SVG
    const replaceBtn = document.getElementById('btn-replace-svg');
    const replaceInput = document.getElementById('replace-svg-input');
    if (replaceBtn && replaceInput) {
      replaceBtn.addEventListener('click', () => replaceInput.click());
      replaceInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            SVGParser.parse(ev.target.result);
            timeline.updateScene(scene.id, {
              svgString: ev.target.result,
              name: file.name.replace('.svg', ''),
            });
          } catch (err) {
            globalStatus.textContent = '解析失败: ' + err.message;
          }
        };
        reader.readAsText(file);
      });
    }

    // Scene Audio
    const sceneAudioBtn = document.getElementById('btn-scene-audio');
    const sceneAudioInput = document.getElementById('scene-audio-input');
    const removeAudioBtn = document.getElementById('btn-remove-audio');

    if (sceneAudioBtn && sceneAudioInput) {
      sceneAudioBtn.addEventListener('click', () => sceneAudioInput.click());
      sceneAudioInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const data = await audioManager.loadAudioFile(file);
          timeline.updateScene(scene.id, { audio: data });
          globalStatus.textContent = '已设置场景配音: ' + data.name;
        } catch (err) {
          globalStatus.textContent = '音频加载失败: ' + err.message;
        }
        sceneAudioInput.value = '';
      });
    }

    if (removeAudioBtn) {
      removeAudioBtn.addEventListener('click', () => {
        timeline.updateScene(scene.id, { audio: null });
        globalStatus.textContent = '已移除场景配音';
      });
    }
  }

  // ---- Preview Current Scene (static) ----
  function previewCurrentScene() {
    const scene = timeline.currentScene;
    animator.stop();
    svgContainer.innerHTML = '';
    textOverlay.innerHTML = '';
    textOverlay.className = '';
    textOverlay.id = 'text-overlay';
    penTip.classList.remove('visible');
    transitionOverlay.classList.remove('active');

    if (!scene) {
      previewCanvas.style.background = '#f0ece7';
      updateProgressDisplay(0);
      return;
    }

    previewCanvas.style.background = scene.bgColor;

    if (scene.type === 'svg' && scene.svgString) {
      try {
        const parsed = SVGParser.parse(scene.svgString);
        // 显示完成态
        svgContainer.appendChild(parsed.svgElement);
      } catch (e) { /* ignore */ }
    }

    renderTextOverlay(scene, 1);
    updateProgressDisplay(0);
  }

  // ---- Render Text Overlay ----
  function renderTextOverlay(scene, progress) {
    textOverlay.innerHTML = '';

    if (scene.type === 'text') {
      textOverlay.classList.add('centered');
    } else {
      textOverlay.classList.remove('centered');
    }

    const showText = progress >= scene.textDelay;

    if (scene.title) {
      const el = document.createElement('div');
      el.className = 'text-line text-title' + (showText ? ' visible' : '');
      el.style.color = scene.titleColor;
      el.textContent = scene.title;
      textOverlay.appendChild(el);
    }

    if (scene.subtitle) {
      const el = document.createElement('div');
      el.className = 'text-line text-subtitle' + (showText ? ' visible' : '');
      el.style.color = scene.subtitleColor;
      el.textContent = scene.subtitle;
      textOverlay.appendChild(el);
    }
  }

  // ---- Play All Scenes ----
  function playAll() {
    if (timeline.scenes.length === 0) return;
    isPlaying = true;
    activeSceneIndex = -1;
    globalStatus.textContent = '播放中...';
    playStartTime = performance.now();
    audioManager.init();

    const tick = () => {
      if (!isPlaying) return;

      const elapsed = (performance.now() - playStartTime) * speed / 1000;
      const total = timeline.totalDuration;

      if (elapsed >= total) {
        // 播放结束
        updateProgressDisplay(1);
        stopPlayback();
        globalStatus.textContent = '播放完成';
        return;
      }

      updateProgressDisplay(elapsed / total);

      const loc = timeline.getSceneAtTime(elapsed);
      if (!loc) { stopPlayback(); return; }

      // 计算当前场景起始时间用于音频同步
      let sceneStartTime = 0;
      for (let i = 0; i < loc.sceneIndex; i++) {
        sceneStartTime += timeline.scenes[i].duration;
      }

      if (loc.sceneIndex !== activeSceneIndex) {
        switchToScene(loc.sceneIndex, loc.sceneProgress);
        activeSceneIndex = loc.sceneIndex;
        audioManager.play(elapsed, loc.scene, sceneStartTime);
      } else {
        updateSceneProgress(loc.scene, loc.sceneProgress);
      }

      playAnimId = requestAnimationFrame(tick);
    };

    playAnimId = requestAnimationFrame(tick);
  }

  function stopPlayback() {
    isPlaying = false;
    if (playAnimId) {
      cancelAnimationFrame(playAnimId);
      playAnimId = null;
    }
    animator.stop();
    audioManager.stop();
    penTip.classList.remove('visible');
    transitionOverlay.classList.remove('active');
    globalStatus.textContent = '已停止';
    previewCurrentScene();
  }

  // ---- Switch to a Scene ----
  function switchToScene(index, progress) {
    const scene = timeline.scenes[index];
    if (!scene) return;

    // Update timeline selection visually
    timeline.currentIndex = index;
    renderTimeline();
    renderScenePanel();

    // Transition
    const prevScene = index > 0 ? timeline.scenes[index - 1] : null;
    if (prevScene && prevScene.transition === 'fade' && progress < 0.05) {
      transitionOverlay.style.background = scene.bgColor;
      transitionOverlay.classList.add('active');
      setTimeout(() => {
        setupScene(scene);
        transitionOverlay.classList.remove('active');
      }, 200);
    } else {
      transitionOverlay.classList.remove('active');
      setupScene(scene);
    }
  }

  function setupScene(scene) {
    svgContainer.innerHTML = '';
    textOverlay.innerHTML = '';
    previewCanvas.style.background = scene.bgColor;

    if (scene.type === 'svg' && scene.svgString) {
      try {
        const parsed = SVGParser.parse(scene.svgString);
        animator.load(parsed);
        animator.setSpeed(speed);
        // 不用 animator.play()，我们手动控制进度
      } catch (e) { /* ignore */ }
    }
  }

  function updateSceneProgress(scene, progress) {
    if (scene.type === 'svg') {
      animator.seekTo(progress);
    }
    renderTextOverlay(scene, progress);
  }

  // ---- Seek to global time (for clicking progress bar) ----
  function seekToGlobalTime(time) {
    const loc = timeline.getSceneAtTime(time);
    if (!loc) return;

    if (loc.sceneIndex !== timeline.currentIndex) {
      timeline.currentIndex = loc.sceneIndex;
      renderTimeline();
      renderScenePanel();
    }

    setupScene(loc.scene);
    updateSceneProgress(loc.scene, loc.sceneProgress);
    updateProgressDisplay(time / timeline.totalDuration);

    // 音频 seek
    let seekSceneStart = 0;
    for (let i = 0; i < loc.sceneIndex; i++) {
      seekSceneStart += timeline.scenes[i].duration;
    }
    audioManager.seek(time, loc.scene, seekSceneStart);
  }

  // ---- Progress Display ----
  function updateProgressDisplay(ratio) {
    progressBar.style.width = (ratio * 100) + '%';
    const total = timeline.totalDuration;
    const current = ratio * total;
    progressTime.textContent = formatTime(current) + ' / ' + formatTime(total);
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return m + ':' + s.toString().padStart(2, '0');
  }

  // ---- Export ----
  async function startExport() {
    const format = document.getElementById('export-format').value;
    const resStr = document.getElementById('export-resolution').value;
    const [w, h] = resStr.split('x').map(Number);
    const bgColor = document.getElementById('export-bg').value;
    const includeAudio = document.getElementById('export-include-audio').checked;
    const progressEl = document.getElementById('export-progress');
    const barEl = document.getElementById('export-bar');
    const statusEl = document.getElementById('export-status');
    const startBtn = document.getElementById('btn-export-start');

    progressEl.hidden = false;
    startBtn.disabled = true;
    statusEl.textContent = '正在导出...';

    const exporter = new Exporter();

    exporter.onProgress((p) => {
      barEl.style.width = (p * 100) + '%';
      statusEl.textContent = '导出中... ' + Math.round(p * 100) + '%';
    });

    // 预解析所有 SVG 场景
    const parsedScenes = timeline.scenes.map(scene => {
      if (scene.type === 'svg' && scene.svgString) {
        try { return SVGParser.parse(scene.svgString); }
        catch (e) { return null; }
      }
      return null;
    });

    // 收集音频轨道
    const audioTracks = [];
    if (includeAudio) {
      let accTime = 0;
      for (const scene of timeline.scenes) {
        if (scene.audio && scene.audio.base64) {
          audioTracks.push({
            base64: scene.audio.base64,
            startTime: accTime,
            duration: scene.duration,
          });
        }
        accTime += scene.duration;
      }
    }

    const bgmData = includeAudio ? audioManager.getBGMData() : null;

    try {
      const blob = await exporter.export({
        width: w,
        height: h,
        bgColor,
        format,
        totalDuration: timeline.totalDuration,
        fps: 30,
        audioTracks,
        bgm: bgmData,
        onStatus: (text) => { statusEl.textContent = text; },
        renderFrame: async (canvas, ctx, globalTime) => {
          const loc = timeline.getSceneAtTime(globalTime);
          if (!loc) return;

          const scene = loc.scene;
          const sceneIdx = loc.sceneIndex;
          const progress = loc.sceneProgress;

          ctx.fillStyle = scene.bgColor;
          ctx.fillRect(0, 0, w, h);

          const parsed = parsedScenes[sceneIdx];
          if (parsed) {
            const svgClone = parsed.svgElement.cloneNode(true);
            const allPaths = svgClone.querySelectorAll('path');
            const strokePhase = 0.85;
            const strokeProgress = Math.min(1, progress / strokePhase);
            const fillProgress = progress > strokePhase ? (progress - strokePhase) / (1 - strokePhase) : 0;

            let accumulated = 0;
            const totalLength = parsed.strokes.reduce((sum, s) => sum + s.length, 0);
            const drawnLength = strokeProgress * totalLength;

            parsed.strokes.forEach((s) => {
              const pathStart = accumulated;
              const pathEnd = accumulated + s.length;
              const clonedEl = svgClone.querySelector('path:nth-of-type(' + (s.index + 1) + ')') || allPaths[s.index];
              if (clonedEl) {
                clonedEl.style.strokeDasharray = s.length;
                if (drawnLength >= pathEnd) {
                  clonedEl.style.strokeDashoffset = 0;
                } else if (drawnLength > pathStart) {
                  const ratio = (drawnLength - pathStart) / s.length;
                  clonedEl.style.strokeDashoffset = s.length * (1 - ratio);
                } else {
                  clonedEl.style.strokeDashoffset = s.length;
                }
                clonedEl.setAttribute('fill', 'none');
              }
              accumulated += s.length;
            });

            const fillCount = parsed.fills.length;
            parsed.fills.forEach((f, i) => {
              const clonedEl = svgClone.querySelector('path:nth-of-type(' + (f.index + 1) + ')') || allPaths[f.index];
              if (clonedEl) {
                const itemStart = i / fillCount;
                const itemEnd = (i + 1) / fillCount;
                if (fillProgress >= itemEnd) {
                  clonedEl.style.opacity = f.originalOpacity;
                } else if (fillProgress > itemStart) {
                  const ratio = (fillProgress - itemStart) / (itemEnd - itemStart);
                  clonedEl.style.opacity = (ratio * parseFloat(f.originalOpacity)).toFixed(2);
                } else {
                  clonedEl.style.opacity = '0';
                }
              }
            });

            const padding = 0.15;
            await Exporter.drawSVGToCanvas(ctx, svgClone, w * padding, h * padding, w * 0.7, h * 0.7);
          }

          if (progress >= scene.textDelay) {
            const textAlpha = Math.min(1, (progress - scene.textDelay) / 0.1);
            ctx.globalAlpha = textAlpha;

            if (scene.title) {
              ctx.font = 'bold ' + Math.round(w / 30) + 'px -apple-system, "PingFang SC", sans-serif';
              ctx.fillStyle = scene.titleColor;
              ctx.textAlign = 'center';
              ctx.fillText(scene.title, w / 2, scene.type === 'text' ? h * 0.45 : h * 0.88);
            }

            if (scene.subtitle) {
              ctx.font = Math.round(w / 50) + 'px -apple-system, "PingFang SC", sans-serif';
              ctx.fillStyle = scene.subtitleColor;
              ctx.textAlign = 'center';
              ctx.fillText(scene.subtitle, w / 2, scene.type === 'text' ? h * 0.55 : h * 0.93);
            }

            ctx.globalAlpha = 1;
          }
        },
      });

      if (blob) {
        const ext = format === 'mp4' ? 'mp4' : 'webm';
        Exporter.download(blob, 'svg-draw-motion.' + ext);
        statusEl.textContent = '导出完成！文件已下载。';
      }
    } catch (err) {
      statusEl.textContent = '导出失败: ' + err.message;
      console.error('Export error:', err);
    } finally {
      startBtn.disabled = false;
    }
  }

  // ---- Load Demo on Start ----
  async function loadDemo() {
    try {
      isRestoring = true;  // 防止 demo 加载过程中的中间状态被记录
      const resp = await fetch('assets/demo.svg');
      const svgText = await resp.text();
      // 添加开场文字场景
      const intro = timeline.addTextScene();
      timeline.updateScene(intro.id, {
        name: '开场',
        title: 'SVG Draw Motion',
        subtitle: '像手在纸上慢慢画出来',
        duration: 3,
        textDelay: 0.1,
      });
      // 添加 SVG 绘制场景
      const svgScene = timeline.addSVGScene(svgText, '灯泡');
      timeline.updateScene(svgScene.id, {
        title: '灯泡的结构',
        subtitle: '灯丝 · 玻璃罩 · 底座',
        duration: 10,
        textDelay: 0.75,
      });
      // 选中第一个场景
      timeline.selectScene(intro.id);
      // 记录初始状态到历史
      isRestoring = false;
      history.push(timeline.scenes);
      updateUndoRedoButtons();
      globalStatus.textContent = '已加载示例 — 点击「播放全部」预览';
    } catch (err) {
      globalStatus.textContent = '就绪 — 添加场景开始制作';
    }
  }

  loadDemo();
})();
