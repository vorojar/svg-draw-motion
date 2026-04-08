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
  timeline.onChange(function() {
    renderTimeline();
    renderScenePanel();
    if (!isPlaying) previewCurrentScene();
    if (!isRestoring) {
      history.push(timeline.scenes);
      updateUndoRedoButtons();
    }
    autoSave();
  });

  // ---- Button Events ----
  document.getElementById('btn-play-all').addEventListener('click', () => {
    if (timeline.scenes.length === 0) return;
    if (isPlaying) {
      stopPlayback();
    } else {
      playAll();
    }
  });


  // ---- 键盘快捷键：空格播放/暂停 ----
  document.addEventListener('keydown', function(e) {
    // 如果焦点在输入框/textarea/select 中，不拦截空格
    var tag = document.activeElement ? document.activeElement.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (isPlaying) {
        stopPlayback();
      } else if (timeline.scenes.length > 0) {
        playAll();
      }
    }
  });



  document.getElementById('btn-add-scene').addEventListener('click', () => {
    fileInput.click();
  });

  document.getElementById('btn-add-text-scene').addEventListener('click', () => {
    timeline.addTextScene();
  });

  // 新建项目
  document.getElementById('btn-new').addEventListener('click', () => {
    if (timeline.scenes.length > 0 && !confirm('确定要新建项目吗？当前内容将被清空。')) return;
    while (timeline.scenes.length > 0) timeline.removeScene(timeline.scenes[0].id);
    audioManager.setBGM(null);
    document.getElementById('btn-bgm').textContent = '♪ 背景音乐';
    globalStatus.textContent = '新项目 — 添加场景开始制作';
    autoSave();
  });

  // ---- Asset Library ----
  const assetModal = document.getElementById('asset-modal');
  const assetCategories = document.getElementById('asset-categories');
  const assetGrid = document.getElementById('asset-grid');
  let currentAssetCategory = 0;

  function renderAssetLibrary(catIndex) {
    currentAssetCategory = catIndex;
    assetCategories.innerHTML = '';
    AssetLibrary.categories.forEach((cat, i) => {
      const btn = document.createElement('button');
      btn.className = 'asset-cat-btn' + (i === catIndex ? ' active' : '');
      btn.textContent = cat.name;
      btn.addEventListener('click', () => renderAssetLibrary(i));
      assetCategories.appendChild(btn);
    });
    assetGrid.innerHTML = '';
    const items = AssetLibrary.categories[catIndex].items;
    items.forEach(item => {
      const div = document.createElement('div');
      div.className = 'asset-item';
      div.innerHTML = item.svg + '<div class="asset-item-name">' + item.name + '</div>';
      div.addEventListener('click', () => {
        try {
          SVGParser.parse(item.svg);
          timeline.addSVGScene(item.svg, item.name);
          assetModal.hidden = true;
          globalStatus.textContent = '已添加素材: ' + item.name;
        } catch (err) {
          globalStatus.textContent = '素材解析失败: ' + err.message;
        }
      });
      assetGrid.appendChild(div);
    });
  }

  document.getElementById('btn-asset-lib').addEventListener('click', () => {
    assetModal.hidden = false;
    renderAssetLibrary(currentAssetCategory);
  });

  document.getElementById('btn-close-assets').addEventListener('click', () => {
    assetModal.hidden = true;
  });

  assetModal.addEventListener('click', (e) => {
    if (e.target === assetModal) assetModal.hidden = true;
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
    ProjectManager.save(timeline, audioManager);
  });

  document.getElementById('btn-open').addEventListener('click', () => {
    projectInput.click();
  });

  projectInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    ProjectManager.load(file, timeline, audioManager).then(() => {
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
        autoSave();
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
      autoSave();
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
      card.style.minWidth = Math.max(100, scene.duration * 16) + 'px';
      card.style.maxWidth = Math.max(100, scene.duration * 16) + 'px';
      card.innerHTML = `
        <div class="scene-card-preview" style="background:${scene.bgColor}">
          ${scene.type === 'svg'
            ? '<div class="card-svg-thumb"></div>'
            : `<div class="card-text-preview">${(scene.textBlocks && scene.textBlocks.length > 0 ? scene.textBlocks[0].text : scene.title) || '文字场景'}</div>`
          }
        </div>
        <div class="scene-card-info">
          <span class="scene-card-name">${scene.name}</span>
          ${scene.audio ? '<span class="scene-card-audio">♪</span>' : ''}
          <span class="scene-card-duration">${scene.duration}s</span>
        </div>
        <div class="scene-card-actions">
          <button class="card-btn" data-action="play-scene" title="播放此场景">▶</button>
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

      // Drag & Drop
      card.draggable = true;
      card.dataset.sceneId = scene.id;

      card.addEventListener('dragstart', (e) => {
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', scene.id);
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        timelineTrack.querySelectorAll('.scene-card').forEach(c => c.classList.remove('drag-over'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const dragging = timelineTrack.querySelector('.scene-card.dragging');
        if (dragging === card) return;
        card.classList.add('drag-over');
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        const draggedId = e.dataTransfer.getData('text/plain');
        if (!draggedId || draggedId === scene.id) return;
        const dropIdx = timeline.scenes.findIndex(s => s.id === scene.id);
        timeline.reorderScene(draggedId, dropIdx);
      });

      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-btn')) return;
        timeline.selectScene(scene.id);
      });

      card.querySelectorAll('.card-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const action = btn.dataset.action;
          if (action === 'play-scene') playSingleScene(scene.id);
          else if (action === 'delete') timeline.removeScene(scene.id);
        });
      });

      // 时长拖拽调整
      var resizeHandle = document.createElement('div');
      resizeHandle.className = 'scene-card-resize';
      resizeHandle.title = '拖拽调整时长';
      card.appendChild(resizeHandle);

      (function(sc, handle, cardEl) {
        var startX = 0, startDuration = 0;
        handle.addEventListener('mousedown', function(e) {
          e.stopPropagation();
          e.preventDefault();
          startX = e.clientX;
          startDuration = sc.duration;
          var onMove = function(ev) {
            var dx = ev.clientX - startX;
            var newDur = Math.max(1, Math.round((startDuration + dx / 30) * 2) / 2);
            timeline.updateScene(sc.id, { duration: newDur });
          };
          var onUp = function() {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
          };
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
        });
      })(scene, resizeHandle, card);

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

    // 确保 textBlocks 存在（向后兼容）
    Timeline.migrateScene(scene);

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
          <label>文字块 <button class="btn-small" id="btn-add-text-block">+ 添加</button></label>
          <div id="text-blocks-list">
            ${(scene.textBlocks || []).map((block, i) => `
              <div class="text-block-card" data-block-index="${i}">
                <div class="block-header">
                  <span>文字块 #${i + 1}</span>
                  <button class="btn-small danger btn-delete-block" data-index="${i}">删除</button>
                </div>
                <textarea class="block-text" data-index="${i}" placeholder="输入文字内容">${block.text || ''}</textarea>
                <div class="block-row">
                  <div>
                    <label>位置</label>
                    <select class="block-position" data-index="${i}">
                      <option value="top" ${block.position === 'top' ? 'selected' : ''}>顶部</option>
                      <option value="center" ${block.position === 'center' ? 'selected' : ''}>居中</option>
                      <option value="bottom" ${block.position === 'bottom' ? 'selected' : ''}>底部</option>
                    </select>
                  </div>
                  <div>
                    <label>字号</label>
                    <select class="block-font-size" data-index="${i}">
                      <option value="large" ${block.fontSize === 'large' ? 'selected' : ''}>大 (28px)</option>
                      <option value="medium" ${block.fontSize === 'medium' ? 'selected' : ''}>中 (20px)</option>
                      <option value="small" ${block.fontSize === 'small' ? 'selected' : ''}>小 (14px)</option>
                    </select>
                  </div>
                </div>
                <div class="block-row">
                  <div>
                    <label>颜色</label>
                    <input type="color" class="block-color" data-index="${i}" value="${block.color || '#1a1a1a'}">
                  </div>
                  <div>
                    <label>动画</label>
                    <select class="block-animation" data-index="${i}">
                      <option value="fade" ${block.animation === 'fade' ? 'selected' : ''}>淡入</option>
                      <option value="typewriter" ${block.animation === 'typewriter' ? 'selected' : ''}>打字机</option>
                      <option value="slide-up" ${block.animation === 'slide-up' ? 'selected' : ''}>上滑入</option>
                      <option value="bounce" ${block.animation === 'bounce' ? 'selected' : ''}>弹出</option>
                      <option value="none" ${block.animation === 'none' ? 'selected' : ''}>直接显示</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label>出现时机 (${(block.delay || 0).toFixed(2)})</label>
                  <input type="range" class="block-delay" data-index="${i}" min="0" max="1" step="0.05" value="${block.delay || 0}">
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="form-group">
          <label>背景颜色</label>
          <div class="color-input-wrap">
            <input type="color" id="prop-bg" value="${scene.bgColor}">
            <input type="text" id="prop-bg-text" value="${scene.bgColor}">
          </div>
        </div>
        ${scene.type === 'svg' ? `
        <div class="form-group">
          <label>绘制效果</label>
          <select id="prop-draw-effect">
            <optgroup label="手绘效果">
              ${Object.keys(DrawEffects.EFFECTS).filter(function(k) { return DrawEffects.EFFECTS[k].category === 'stroke'; }).map(function(k) {
                var e = DrawEffects.EFFECTS[k];
                return '<option value="' + k + '" ' + (scene.drawEffect === k ? 'selected' : '') + '>' + e.name + '</option>';
              }).join('')}
            </optgroup>
            <optgroup label="Fill 动画">
              ${Object.keys(DrawEffects.EFFECTS).filter(function(k) { return DrawEffects.EFFECTS[k].category === 'fill'; }).map(function(k) {
                var e = DrawEffects.EFFECTS[k];
                return '<option value="' + k + '" ' + (scene.drawEffect === k ? 'selected' : '') + '>' + e.name + '</option>';
              }).join('')}
            </optgroup>
          </select>
          <span style="font-size:11px;color:#777;margin-top:2px" id="effect-desc">${DrawEffects.EFFECTS[scene.drawEffect || 'basic'] ? DrawEffects.EFFECTS[scene.drawEffect || 'basic'].desc : ''}</span>
        </div>
        ` : ''}
        <div class="form-group">
          <label>转场效果</label>
          <select id="prop-transition">
            <option value="fade" ${scene.transition === 'fade' ? 'selected' : ''}>淡入淡出</option>
            <option value="wipe" ${scene.transition === 'wipe' ? 'selected' : ''}>擦除</option>
            <option value="slide" ${scene.transition === 'slide' ? 'selected' : ''}>滑入</option>
            <option value="zoom" ${scene.transition === 'zoom' ? 'selected' : ''}>缩放</option>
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
    bind('prop-bg', 'bgColor');
    bind('prop-bg-text', 'bgColor');
    bind('prop-transition', 'transition');
    bind('prop-draw-effect', 'drawEffect');

    // 效果描述联动
    var drawEffectSelect = document.getElementById('prop-draw-effect');
    var effectDescEl = document.getElementById('effect-desc');
    if (drawEffectSelect && effectDescEl) {
      drawEffectSelect.addEventListener('change', function() {
        var info = DrawEffects.EFFECTS[drawEffectSelect.value];
        effectDescEl.textContent = info ? info.desc : '';
      });
    }

    // Sync color picker and text
    const syncColor = (pickerId, textId) => {
      const picker = document.getElementById(pickerId);
      const text = document.getElementById(textId);
      if (!picker || !text) return;
      picker.addEventListener('input', () => { text.value = picker.value; });
      text.addEventListener('input', () => { picker.value = text.value; });
    };
    syncColor('prop-bg', 'prop-bg-text');

    // ---- Text Blocks 事件绑定 ----
    // 添加文字块按钮
    const addBlockBtn = document.getElementById('btn-add-text-block');
    if (addBlockBtn) {
      addBlockBtn.addEventListener('click', () => {
        const blocks = scene.textBlocks || [];
        blocks.push({
          text: '',
          position: 'bottom',
          fontSize: 'large',
          color: '#1a1a1a',
          animation: 'fade',
          delay: 0.7,
        });
        timeline.updateScene(scene.id, { textBlocks: blocks });
      });
    }

    // 删除文字块
    panelBody.querySelectorAll('.btn-delete-block').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.index);
        const blocks = [...(scene.textBlocks || [])];
        blocks.splice(idx, 1);
        timeline.updateScene(scene.id, { textBlocks: blocks });
      });
    });

    // 文字块属性变更
    const updateBlock = (className, prop, transform) => {
      panelBody.querySelectorAll('.' + className).forEach(el => {
        const handler = () => {
          const idx = parseInt(el.dataset.index);
          const blocks = [...(scene.textBlocks || [])];
          if (blocks[idx]) {
            blocks[idx] = { ...blocks[idx], [prop]: transform ? transform(el.value) : el.value };
            // 同步更新向后兼容字段
            syncTextBlocksToLegacy(scene, blocks);
            timeline.updateScene(scene.id, { textBlocks: blocks });
          }
        };
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
      });
    };

    updateBlock('block-text', 'text');
    updateBlock('block-position', 'position');
    updateBlock('block-font-size', 'fontSize');
    updateBlock('block-color', 'color');
    updateBlock('block-animation', 'animation');
    updateBlock('block-delay', 'delay', parseFloat);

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
    resetTextOverlay();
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
  let _textSceneRendered = null; // 当前已渲染的场景 ID
  let _textBlockEls = [];

  function renderTextOverlay(scene, progress) {
    Timeline.migrateScene(scene);
    var blocks = scene.textBlocks || [];

    // 场景变化或首次渲染时重建 DOM
    if (scene.id !== _textSceneRendered) {
      _textSceneRendered = scene.id;
      _textBlockEls = [];
      textOverlay.innerHTML = '';
      textOverlay.classList.remove('centered');

      if (blocks.length === 0) return;

      var groups = { top: [], center: [], bottom: [] };
      blocks.forEach(function(block) {
        var pos = block.position || 'bottom';
        if (!groups[pos]) groups[pos] = [];
        groups[pos].push(block);
      });

      ['top', 'center', 'bottom'].forEach(function(pos) {
        var posBlocks = groups[pos];
        if (posBlocks.length === 0) return;

        var container = document.createElement('div');
        container.className = 'text-block-' + pos;
        textOverlay.appendChild(container);

        posBlocks.forEach(function(block) {
          var el = document.createElement('div');

          var animClass = '';
          if (block.animation === 'typewriter') animClass = ' typewriter';
          else if (block.animation === 'slide-up') animClass = ' slide-up';
          else if (block.animation === 'bounce') animClass = ' bounce';
          else if (block.animation === 'none') animClass = ' anim-none';

          var sizeClass = ' text-size-' + (block.fontSize || 'large');

          el.className = 'text-line' + sizeClass + animClass;
          el.style.color = block.color || '#1a1a1a';
          el.textContent = block.text || '';

          if (block.animation === 'typewriter') {
            el.style.setProperty('--char-count', (block.text || '').length);
          }

          container.appendChild(el);
          _textBlockEls.push({ el: el, delay: block.delay || 0, wasVisible: false });
        });
      });
    }

    // 每帧更新可见性
    _textBlockEls.forEach(function(item) {
      var shouldShow = progress >= item.delay;
      if (shouldShow && !item.wasVisible) {
        item.wasVisible = true;
        item.el.classList.add('visible');
      } else if (!shouldShow && item.wasVisible) {
        item.wasVisible = false;
        item.el.classList.remove('visible');
      }
    });
  }

  function resetTextOverlay() {
    _textSceneRendered = null;
    _textBlockEls = [];
  }

  /**
   * 同步 textBlocks 到向后兼容的 title/subtitle 字段
   */
  function syncTextBlocksToLegacy(scene, blocks) {
    if (blocks.length > 0) {
      scene.title = blocks[0].text || '';
      scene.titleColor = blocks[0].color || '#1a1a1a';
      scene.textDelay = blocks[0].delay || 0;
    } else {
      scene.title = '';
    }
    if (blocks.length > 1) {
      scene.subtitle = blocks[1].text || '';
      scene.subtitleColor = blocks[1].color || '#555555';
    } else {
      scene.subtitle = '';
    }
  }


  // ---- 单场景播放 ----
  function playSingleScene(sceneId) {
    var idx = timeline.scenes.findIndex(function(s) { return s.id === sceneId; });
    if (idx === -1) return;
    var scene = timeline.scenes[idx];

    isPlaying = true;
    activeSceneIndex = -1;
    globalStatus.textContent = '播放场景: ' + scene.name;
    document.getElementById('btn-play-all').textContent = '■ 停止';
    document.getElementById('btn-play-all').classList.remove('primary');

    // 计算该场景的起始时间
    var sceneStartGlobal = 0;
    for (var i = 0; i < idx; i++) sceneStartGlobal += timeline.scenes[i].duration;

    playStartTime = performance.now() - (sceneStartGlobal * 1000 / speed);
    audioManager.init();

    var tick = function() {
      if (!isPlaying) return;

      var elapsed = (performance.now() - playStartTime) * speed / 1000;
      var sceneElapsed = elapsed - sceneStartGlobal;
      var progress = Math.min(1, sceneElapsed / scene.duration);

      if (sceneElapsed >= scene.duration) {
        updateProgressDisplay((sceneStartGlobal + scene.duration) / timeline.totalDuration);
        stopPlayback();
        globalStatus.textContent = '场景播放完成';
        return;
      }

      updateProgressDisplay((sceneStartGlobal + sceneElapsed) / timeline.totalDuration);

      if (activeSceneIndex !== idx) {
        switchToScene(idx, progress);
        activeSceneIndex = idx;
        audioManager.play(elapsed, scene, sceneStartGlobal);
      } else {
        updateSceneProgress(scene, progress);
      }

      playAnimId = requestAnimationFrame(tick);
    };

    playAnimId = requestAnimationFrame(tick);
  }

  // ---- Play All Scenes ----
  function playAll() {
    if (timeline.scenes.length === 0) return;
    isPlaying = true;
    activeSceneIndex = -1;
    globalStatus.textContent = '播放中...';
    document.getElementById('btn-play-all').textContent = '■ 停止';
    document.getElementById('btn-play-all').classList.remove('primary');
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
    document.getElementById('btn-play-all').textContent = '▶ 播放';
    document.getElementById('btn-play-all').classList.add('primary');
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
    const transition = prevScene ? prevScene.transition : 'none';

    // 清除所有转场 class
    transitionOverlay.classList.remove('active', 'wipe-enter', 'wipe-exit', 'slide-enter', 'slide-exit', 'zoom-enter');
    transitionOverlay.style.opacity = '';

    if (transition !== 'none' && progress < 0.05) {
      transitionOverlay.style.background = scene.bgColor;

      if (transition === 'fade') {
        transitionOverlay.classList.add('active');
        setTimeout(() => {
          setupScene(scene);
          transitionOverlay.classList.remove('active');
        }, 200);
      } else if (transition === 'wipe') {
        transitionOverlay.style.opacity = '1';
        transitionOverlay.classList.add('wipe-enter');
        setTimeout(() => {
          setupScene(scene);
          transitionOverlay.classList.remove('wipe-enter');
          transitionOverlay.classList.add('wipe-exit');
          setTimeout(() => {
            transitionOverlay.classList.remove('wipe-exit');
            transitionOverlay.style.opacity = '';
          }, 500);
        }, 500);
      } else if (transition === 'slide') {
        transitionOverlay.style.opacity = '1';
        transitionOverlay.classList.add('slide-enter');
        setTimeout(() => {
          setupScene(scene);
          transitionOverlay.classList.remove('slide-enter');
          transitionOverlay.classList.add('slide-exit');
          setTimeout(() => {
            transitionOverlay.classList.remove('slide-exit');
            transitionOverlay.style.opacity = '';
          }, 400);
        }, 400);
      } else if (transition === 'zoom') {
        transitionOverlay.style.opacity = '1';
        transitionOverlay.classList.add('zoom-enter');
        setTimeout(() => {
          setupScene(scene);
          transitionOverlay.classList.remove('zoom-enter');
          transitionOverlay.style.opacity = '';
        }, 400);
      }
    } else {
      setupScene(scene);
    }

    // 切换场景后立即渲染文字，不等下一帧
    updateSceneProgress(scene, progress);
  }

  function setupScene(scene) {
    svgContainer.innerHTML = '';
    textOverlay.innerHTML = '';
    resetTextOverlay();
    previewCanvas.style.background = scene.bgColor;

    if (scene.type === 'svg' && scene.svgString) {
      try {
        const parsed = SVGParser.parse(scene.svgString);
        animator.load(parsed, scene.pathSettings, scene.drawEffect || 'basic');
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
    var format = 'mp4';
    var resStr = document.getElementById('export-resolution').value;
    var exportW = parseInt(resStr.split('x')[0]);
    var exportH = parseInt(resStr.split('x')[1]);
    var progressEl = document.getElementById('export-progress');
    var barEl = document.getElementById('export-bar');
    var statusEl = document.getElementById('export-status');
    var startBtn = document.getElementById('btn-export-start');

    progressEl.hidden = false;
    startBtn.disabled = true;

    var totalDuration = timeline.totalDuration;
    var fps = 30;
    var totalFrames = Math.ceil(totalDuration * fps);

    var exporter = new Exporter();
    exporter.onProgress(function(p) { barEl.style.width = (p * 100) + '%'; });

    // 预解析所有 SVG 场景
    var parsedScenes = timeline.scenes.map(function(scene) {
      if (scene.type === 'svg' && scene.svgString) {
        try { return SVGParser.parse(scene.svgString); }
        catch (e) { return null; }
      }
      return null;
    });

    // Canvas 2D 渲染函数
    async function renderFrameToCanvas(ctx, w, h, currentTime) {
      var loc = timeline.getSceneAtTime(currentTime);
      if (!loc) return;

      var scene = loc.scene;
      var sceneIdx = loc.sceneIndex;
      var progress = loc.sceneProgress;
      var parsed = parsedScenes[sceneIdx];

      // 1. 背景
      ctx.fillStyle = scene.bgColor || '#f0ece7';
      ctx.fillRect(0, 0, w, h);

      // 2. SVG 绘制动画
      if (parsed) {
        // 克隆并应用动画进度
        var svgClone = parsed.svgElement.cloneNode(true);
        var strokePhase = 0.85;
        var strokeProgress = Math.min(1, progress / strokePhase);
        var fillProgress = progress > strokePhase ? (progress - strokePhase) / (1 - strokePhase) : 0;
        var totalLength = parsed.strokes.reduce(function(sum, s) { return sum + s.length; }, 0);
        var drawnLength = strokeProgress * totalLength;
        var accumulated = 0;

        // 应用 stroke 进度
        parsed.strokes.forEach(function(s) {
          // 通过 index 在克隆中找到对应元素
          var allPaths = svgClone.querySelectorAll('path');
          var el = allPaths[s.index];
          if (!el) return;
          el.style.strokeDasharray = s.length;
          if (drawnLength >= accumulated + s.length) {
            el.style.strokeDashoffset = 0;
          } else if (drawnLength > accumulated) {
            el.style.strokeDashoffset = s.length * (1 - (drawnLength - accumulated) / s.length);
          } else {
            el.style.strokeDashoffset = s.length;
          }
          el.setAttribute('fill', 'none');
          accumulated += s.length;
        });

        // 应用 fill 进度
        var fillCount = parsed.fills.length;
        parsed.fills.forEach(function(f, i) {
          var allPaths = svgClone.querySelectorAll('path');
          var el = allPaths[f.index];
          if (!el) return;
          var itemStart = i / fillCount;
          var itemEnd = (i + 1) / fillCount;
          if (fillProgress >= itemEnd) {
            el.style.opacity = f.originalOpacity;
          } else if (fillProgress > itemStart) {
            el.style.opacity = ((fillProgress - itemStart) / (itemEnd - itemStart) * parseFloat(f.originalOpacity)).toFixed(2);
          } else {
            el.style.opacity = '0';
          }
        });

        // 将修改后的 SVG 渲染到 canvas
        var serializer = new XMLSerializer();
        var svgStr = serializer.serializeToString(svgClone);
        var dataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);

        await new Promise(function(resolve) {
          var img = new Image();
          img.onload = function() {
            // 居中绘制，保持宽高比
            var vb = svgClone.viewBox.baseVal;
            var svgW, svgH;
            if (vb && vb.width > 0) {
              var aspect = vb.width / vb.height;
              var maxW = w * 0.65;
              var maxH = h * 0.65;
              if (maxW / aspect > maxH) {
                svgH = maxH;
                svgW = maxH * aspect;
              } else {
                svgW = maxW;
                svgH = maxW / aspect;
              }
            } else {
              svgW = w * 0.5;
              svgH = h * 0.5;
            }
            var svgX = (w - svgW) / 2;
            var svgY = (h - svgH) / 2 - h * 0.05;
            ctx.drawImage(img, svgX, svgY, svgW, svgH);
            resolve();
          };
          img.onerror = function() { resolve(); };
          img.src = dataUrl;
        });
      }

      // 3. 文字
      Timeline.migrateScene(scene);
      var blocks = scene.textBlocks || [];
      var fontSizes = { large: Math.round(w / 28), medium: Math.round(w / 42), small: Math.round(w / 58) };
      var posCounters = { top: 0, center: 0, bottom: 0 };

      blocks.forEach(function(block) {
        if (!block.text) return;
        var delay = block.delay || 0;
        if (progress < delay) return;

        var fontSize = fontSizes[block.fontSize] || fontSizes.large;
        var isBold = block.fontSize === 'large';
        ctx.font = (isBold ? 'bold ' : '') + fontSize + 'px -apple-system, "PingFang SC", "Hiragino Sans GB", sans-serif';
        ctx.fillStyle = block.color || '#1a1a1a';
        ctx.textAlign = 'center';

        var pos = block.position || 'bottom';
        var baseY = pos === 'top' ? h * 0.1 : pos === 'center' ? h * 0.45 : h * 0.82;
        var y = baseY + posCounters[pos] * (fontSize + 10);
        posCounters[pos]++;

        // 动画
        var elapsed = progress - delay;
        if (block.animation === 'typewriter') {
          var charRatio = Math.min(1, elapsed / 0.15);
          var text = block.text.substring(0, Math.ceil(charRatio * block.text.length));
          ctx.globalAlpha = 1;
          ctx.fillText(text, w / 2, y);
        } else if (block.animation === 'none') {
          ctx.globalAlpha = 1;
          ctx.fillText(block.text, w / 2, y);
        } else {
          // fade / slide-up / bounce
          ctx.globalAlpha = Math.min(1, elapsed / 0.08);
          ctx.fillText(block.text, w / 2, y);
        }
        ctx.globalAlpha = 1;
      });
    }

    try {
      var blob;
      if (format === 'mp4' && await Exporter.supportsWebCodecs()) {
        statusEl.textContent = '硬件 H.264 编码...';
        // 收集音频
        var audioTracks = [];
        var accTime = 0;
        timeline.scenes.forEach(function(sc) {
          if (sc.audio && sc.audio.base64) {
            audioTracks.push({ base64: sc.audio.base64, startTime: accTime });
          }
          accTime += sc.duration;
        });
        var bgmData = audioManager.getBGMData();

        blob = await exporter.exportMP4({
          width: exportW, height: exportH, fps: fps, totalFrames: totalFrames,
          totalDuration: totalDuration,
          renderFrame: renderFrameToCanvas,
          onStatus: function(t) { statusEl.textContent = t; },
          audioTracks: audioTracks,
          bgm: bgmData,
        });
        Exporter.download(blob, 'svg-draw-motion.mp4');
        statusEl.textContent = '导出完成！MP4 已下载。';
      } else {
        if (format === 'mp4') statusEl.textContent = '浏览器不支持 WebCodecs，使用 WebM...';
        blob = await exporter.exportWebM({
          width: exportW, height: exportH, fps: fps, totalFrames: totalFrames,
          renderFrame: renderFrameToCanvas,
          onStatus: function(t) { statusEl.textContent = t; },
        });
        Exporter.download(blob, 'svg-draw-motion.webm');
        statusEl.textContent = '导出完成！WebM 已下载。';
      }
    } catch (err) {
      statusEl.textContent = '导出失败: ' + err.message;
      console.error('Export error:', err);
    } finally {
      startBtn.disabled = false;
    }
  }

  // ---- Template Selector ----
  var templateModal = document.getElementById('template-modal');
  var templateGrid = document.getElementById('template-grid');

  document.getElementById('btn-templates').addEventListener('click', function() {
    templateModal.hidden = false;
    renderTemplates();
  });

  document.getElementById('btn-close-templates').addEventListener('click', function() {
    templateModal.hidden = true;
  });

  function renderTemplates() {
    templateGrid.innerHTML = '';
    Templates.list.forEach(function(tmpl) {
      var card = document.createElement('div');
      card.className = 'template-card';
      card.innerHTML = '<div class="template-card-icon">' + tmpl.icon + '</div>' +
        '<div class="template-card-name">' + tmpl.name + '</div>' +
        '<div class="template-card-desc">' + tmpl.description + '</div>' +
        '<div class="template-card-scenes">' + tmpl.scenes.length + ' 个场景</div>';
      card.addEventListener('click', function() {
        Templates.apply(tmpl.id, timeline);
        templateModal.hidden = true;
        globalStatus.textContent = '已应用模板：' + tmpl.name;
      });
      templateGrid.appendChild(card);
    });
  }

  // ---- Audio Sync in Playback ----
  // 在 playAll 的 tick 中已有 audioManager.play()
  // 这里增强：每帧同步音频时间防止漂移
  var _origPlayAll = playAll;

  // ---- 自动保存/恢复到 localStorage ----
  function autoSave() {
    try {
      var data = {
        scenes: timeline.scenes,
        bgm: audioManager.getBGMData(),
      };
      localStorage.setItem('svg-draw-motion-autosave', JSON.stringify(data));
    } catch (e) {}
  }

  function autoRestore() {
    try {
      var raw = localStorage.getItem('svg-draw-motion-autosave');
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.scenes) || data.scenes.length === 0) return false;

      timeline.scenes.length = 0;
      timeline.currentIndex = -1;
      data.scenes.forEach(function(s) {
        var scene = Object.assign({
          id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          type: 'text', name: '未命名', svgString: null,
          title: '', subtitle: '', duration: 4, textDelay: 0.5,
          transition: 'fade', bgColor: '#f0ece7', audio: null,
        }, s);
        Timeline.migrateScene(scene);
        timeline.scenes.push(scene);
      });
      if (timeline.scenes.length > 0) timeline.currentIndex = 0;
      if (data.bgm) {
        audioManager.setBGM(data.bgm);
        var bgmBtn = document.getElementById('btn-bgm');
        if (bgmBtn) bgmBtn.textContent = '♪ ' + data.bgm.name;
      }
      timeline._emit();
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---- Load Demo on Start ----
  async function loadDemo() {
    // 先尝试从 localStorage 恢复
    isRestoring = true;
    if (autoRestore()) {
      isRestoring = false;
      history.push(timeline.scenes);
      updateUndoRedoButtons();
      globalStatus.textContent = '已恢复上次编辑内容';
      return;
    }
    try {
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
        textBlocks: [
          { text: 'SVG Draw Motion', position: 'center', fontSize: 'large', color: '#1a1a1a', animation: 'fade', delay: 0.1 },
          { text: '像手在纸上慢慢画出来', position: 'center', fontSize: 'medium', color: '#555555', animation: 'fade', delay: 0.1 },
        ],
      });
      // 添加 SVG 绘制场景
      const svgScene = timeline.addSVGScene(svgText, '灯泡');
      timeline.updateScene(svgScene.id, {
        title: '灯泡的结构',
        subtitle: '灯丝 · 玻璃罩 · 底座',
        duration: 10,
        textDelay: 0.75,
        textBlocks: [
          { text: '灯泡的结构', position: 'bottom', fontSize: 'large', color: '#1a1a1a', animation: 'fade', delay: 0.75 },
          { text: '灯丝 · 玻璃罩 · 底座', position: 'bottom', fontSize: 'medium', color: '#555555', animation: 'fade', delay: 0.75 },
        ],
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
