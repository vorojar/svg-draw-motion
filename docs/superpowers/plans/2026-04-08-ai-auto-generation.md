# AI 全自动动画生成 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用户输入一个主题，系统自动生成完整手绘动画（脚本→SVG→配音→时间线），支持场景级审查和重新生成。

**Architecture:** 新增 AI Director 模块作为编排器，串行管道（脚本→SVG→TTS→装配）。通过 OpenAI 兼容 API 格式调用 LLM，TTS 独立配置（首批 Azure TTS）。所有 AI 调用在前端完成，用户自带 API Key。

**Tech Stack:** Vanilla JavaScript（和现有项目一致），OpenAI 兼容 Chat Completions API，Azure Cognitive Services TTS REST API，Web Audio API。

---

## 文件结构

| 文件 | 职责 |
|------|------|
| **新建** `js/ai-config.js` | AI 配置管理（LLM/TTS 的 endpoint、key、模型），localStorage 持久化 |
| **新建** `js/tts-adapter.js` | TTS 服务适配层，首批实现 AzureTTSAdapter |
| **新建** `js/ai-director.js` | 全流程编排器：脚本生成→SVG 生成→TTS 配音→时间线装配 |
| **修改** `index.html` | 新增 AI 设置弹窗 HTML、AI 生成弹窗 HTML、审查视图 HTML，引入新 JS 文件 |
| **修改** `css/style.css` | AI 相关弹窗和审查视图的样式 |
| **修改** `js/app.js` | 新增 AI 设置/生成按钮事件绑定，接入 AI Director |

---

### Task 1: AI 配置管理模块（ai-config.js）

**Files:**
- Create: `js/ai-config.js`

- [ ] **Step 1: 创建 ai-config.js 基础结构**

```javascript
/**
 * AIConfig - AI 服务配置管理
 * 管理 LLM 和 TTS 的 API 配置，持久化到 localStorage
 */
class AIConfig {
  static STORAGE_KEY = 'svg-draw-motion-ai-config';

  static defaultConfig() {
    return {
      llm: {
        baseUrl: 'https://api.openai.com/v1',
        apiKey: '',
        model: 'gpt-4o',
      },
      tts: {
        provider: 'azure',
        apiKey: '',
        region: 'eastasia',
        voice: 'zh-CN-XiaoxiaoNeural',
      },
    };
  }

  static load() {
    try {
      const raw = localStorage.getItem(AIConfig.STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        // 合并默认值，防止旧配置缺少新字段
        const def = AIConfig.defaultConfig();
        return {
          llm: { ...def.llm, ...saved.llm },
          tts: { ...def.tts, ...saved.tts },
        };
      }
    } catch (e) { /* ignore */ }
    return AIConfig.defaultConfig();
  }

  static save(config) {
    localStorage.setItem(AIConfig.STORAGE_KEY, JSON.stringify(config));
  }

  /**
   * 测试 LLM 连接
   * @param {Object} llmConfig - { baseUrl, apiKey, model }
   * @returns {Promise<{ok: boolean, error?: string}>}
   */
  static async testLLM(llmConfig) {
    try {
      const resp = await fetch(`${llmConfig.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${llmConfig.apiKey}`,
        },
        body: JSON.stringify({
          model: llmConfig.model,
          messages: [{ role: 'user', content: '回复 ok' }],
          max_tokens: 5,
        }),
      });
      if (!resp.ok) {
        const err = await resp.text();
        return { ok: false, error: `HTTP ${resp.status}: ${err}` };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  /**
   * 测试 TTS 连接
   * @param {Object} ttsConfig - { provider, apiKey, region, voice }
   * @returns {Promise<{ok: boolean, error?: string}>}
   */
  static async testTTS(ttsConfig) {
    try {
      if (ttsConfig.provider === 'azure') {
        const url = `https://${ttsConfig.region}.tts.speech.microsoft.com/cognitiveservices/v1`;
        const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'><voice name='${ttsConfig.voice}'>测试</voice></speak>`;
        const resp = await fetch(url, {
          method: 'POST',
          headers: {
            'Ocp-Apim-Subscription-Key': ttsConfig.apiKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3',
          },
          body: ssml,
        });
        if (!resp.ok) {
          const err = await resp.text();
          return { ok: false, error: `HTTP ${resp.status}: ${err}` };
        }
        return { ok: true };
      }
      return { ok: false, error: `不支持的 TTS 服务: ${ttsConfig.provider}` };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  /**
   * 检查配置是否就绪（LLM 和 TTS 都有 API Key）
   */
  static isReady(config) {
    return !!(config.llm.apiKey && config.tts.apiKey);
  }
}
```

- [ ] **Step 2: 验证文件可加载**

在浏览器控制台运行：
```javascript
console.log(AIConfig.defaultConfig());
console.log(AIConfig.load());
```
Expected: 输出默认配置对象，无报错。

- [ ] **Step 3: Commit**

```bash
git add js/ai-config.js
git commit -m "feat: 添加 AI 配置管理模块"
```

---

### Task 2: TTS 适配器（tts-adapter.js）

**Files:**
- Create: `js/tts-adapter.js`

- [ ] **Step 1: 创建 tts-adapter.js**

```javascript
/**
 * TTSAdapter - TTS 服务适配层
 * 提供统一接口，首批实现 Azure TTS
 */
class TTSAdapter {
  /**
   * 合成语音
   * @param {string} text - 要合成的文本
   * @param {Object} config - TTS 配置 { provider, apiKey, region, voice }
   * @returns {Promise<{base64: string, duration: number}>}
   */
  static async synthesize(text, config) {
    if (config.provider === 'azure') {
      return TTSAdapter._azureSynthesize(text, config);
    }
    throw new Error(`不支持的 TTS 服务: ${config.provider}`);
  }

  /**
   * Azure TTS 实现
   */
  static async _azureSynthesize(text, config) {
    const url = `https://${config.region}.tts.speech.microsoft.com/cognitiveservices/v1`;
    const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'>
  <voice name='${config.voice}'>
    <prosody rate='0%' pitch='0%'>${TTSAdapter._escapeXml(text)}</prosody>
  </voice>
</speak>`;

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': config.apiKey,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3',
      },
      body: ssml,
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Azure TTS 失败 (${resp.status}): ${errText}`);
    }

    const arrayBuffer = await resp.arrayBuffer();

    // 转 base64 data URL
    const base64 = TTSAdapter._arrayBufferToBase64DataUrl(arrayBuffer, 'audio/mpeg');

    // 用 Web Audio API 获取时长
    const audioCtx = new AudioContext();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const duration = audioBuffer.duration;
    audioCtx.close();

    return { base64, duration };
  }

  static _escapeXml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  static _arrayBufferToBase64DataUrl(buffer, mimeType) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `data:${mimeType};base64,${btoa(binary)}`;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add js/tts-adapter.js
git commit -m "feat: 添加 TTS 适配器，支持 Azure TTS"
```

---

### Task 3: AI Director 编排器（ai-director.js）

**Files:**
- Create: `js/ai-director.js`

- [ ] **Step 1: 创建 ai-director.js — LLM 调用基础方法**

```javascript
/**
 * AIDirector - AI 全自动动画生成编排器
 *
 * 流程：输入主题 → 生成脚本 → 生成 SVG → TTS 配音 → 装配时间线
 */
class AIDirector {
  constructor() {
    this.config = null;
    this.aborted = false;
    this._onProgress = null;
  }

  onProgress(cb) { this._onProgress = cb; }

  abort() { this.aborted = true; }

  _emit(stage, current, total, detail) {
    if (this._onProgress) {
      this._onProgress({ stage, current, total, detail });
    }
  }

  /**
   * 调用 LLM Chat Completions API
   * @param {Array} messages - [{ role, content }]
   * @returns {Promise<string>} - assistant 回复内容
   */
  async _callLLM(messages) {
    const { baseUrl, apiKey, model } = this.config.llm;
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
      }),
    });
    if (!resp.ok) {
      const err = await resp.text();
      throw new Error(`LLM 调用失败 (${resp.status}): ${err}`);
    }
    const data = await resp.json();
    return data.choices[0].message.content;
  }
```

- [ ] **Step 2: 添加脚本生成方法**

在 AIDirector 类中继续添加：

```javascript
  /**
   * 第一步：生成结构化脚本
   * @param {string} topic - 用户输入的主题
   * @param {number} sceneCount - 场景数量
   * @returns {Promise<Object>} - 结构化脚本
   */
  async generateScript(topic, sceneCount) {
    this._emit('script', 0, 1, '正在生成脚本...');

    const assetNames = [];
    for (const cat of AssetLibrary.categories) {
      for (const item of cat.items) {
        assetNames.push(item.name);
      }
    }

    const systemPrompt = `你是一个手绘动画脚本编剧。根据用户给出的主题，生成一个手绘动画脚本。

要求：
1. 拆分为 ${sceneCount} 个场景，每个场景包含一个核心概念
2. 每个场景的旁白 narration 控制在 30-60 字，适合配音朗读
3. 为每个场景描述需要的简笔画内容 svgDescription
4. 提供搜索关键词 svgKeywords（用于匹配素材库）
5. 建议每个场景的时长 duration（秒，范围 5-15）
6. 第一个场景作为标题场景，最后一个场景作为总结

当前素材库已有的素材名称：${assetNames.join('、')}
如果关键词能匹配到已有素材，优先使用。

输出严格 JSON 格式，不要包含任何其他文字：
{
  "title": "主题标题",
  "scenes": [
    {
      "name": "场景名称",
      "narration": "旁白文字",
      "svgDescription": "需要绘制的简笔画描述",
      "svgKeywords": ["关键词1", "关键词2"],
      "duration": 8,
      "transition": "fade"
    }
  ]
}`;

    const content = await this._callLLM([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `主题：${topic}` },
    ]);

    // 提取 JSON
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('LLM 返回的脚本格式无法解析');

    const script = JSON.parse(jsonMatch[0]);
    if (!script.scenes || !Array.isArray(script.scenes)) {
      throw new Error('脚本缺少 scenes 数组');
    }

    this._emit('script', 1, 1, `脚本生成完成，${script.scenes.length} 个场景`);
    return script;
  }
```

- [ ] **Step 3: 添加 SVG 生成方法（素材匹配 + LLM 生成）**

```javascript
  /**
   * 第二步：为每个场景生成或匹配 SVG
   * @param {Array} scenes - 脚本中的场景数组
   * @returns {Promise<Array>} - 每个场景附带 svgString 或 null
   */
  async generateSVGs(scenes) {
    const total = scenes.length;
    for (let i = 0; i < total; i++) {
      if (this.aborted) throw new Error('已取消');
      const scene = scenes[i];
      this._emit('svg', i, total, `正在生成 SVG (${i + 1}/${total}): ${scene.name}`);

      // 1. 尝试匹配内置素材库
      const matched = this._matchAsset(scene.svgKeywords);
      if (matched) {
        scene.svgString = matched;
        continue;
      }

      // 2. LLM 生成 SVG
      scene.svgString = await this._generateSVGByLLM(scene.svgDescription);
    }
    this._emit('svg', total, total, 'SVG 生成完成');
    return scenes;
  }

  /**
   * 在内置素材库中匹配关键词
   * @param {Array<string>} keywords
   * @returns {string|null} SVG 字符串或 null
   */
  _matchAsset(keywords) {
    if (!keywords || keywords.length === 0) return null;
    for (const cat of AssetLibrary.categories) {
      for (const item of cat.items) {
        for (const kw of keywords) {
          if (item.name.includes(kw) || kw.includes(item.name)) {
            return item.svg;
          }
        }
      }
    }
    return null;
  }

  /**
   * 用 LLM 生成 SVG 代码
   * @param {string} description - SVG 描述
   * @param {number} retries - 重试次数
   * @returns {Promise<string|null>} SVG 字符串或 null（降级为文字场景）
   */
  async _generateSVGByLLM(description, retries = 1) {
    const prompt = `你是一个 SVG 简笔画生成器。根据描述生成适合手绘动画的 SVG。

约束：
1. viewBox="0 0 200 200"
2. 只使用 <path> 元素，用 stroke 绘制，fill="none"
3. 路径数量不超过 20 条
4. stroke="#2c2c2c"，stroke-width 在 1.5~3 之间
5. stroke-linecap="round"，stroke-linejoin="round"
6. 风格：简洁线条画，类似白板手绘
7. 只输出 <svg>...</svg> 代码，不要任何解释

描述：${description}`;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const content = await this._callLLM([
          { role: 'user', content: prompt },
        ]);

        const svgMatch = content.match(/<svg[\s\S]*?<\/svg>/i);
        if (!svgMatch) continue;

        const svgString = svgMatch[0];

        // 验证 SVG 可被解析为动画
        const parser = new DOMParser();
        const doc = parser.parseFromString(svgString, 'image/svg+xml');
        if (doc.querySelector('parsererror')) continue;

        const parsed = SVGParser.parse(svgString);
        if (parsed.strokes.length > 0) return svgString;
      } catch (e) {
        if (attempt === retries) return null;
      }
    }
    return null;
  }
```

- [ ] **Step 4: 添加 TTS 配音方法**

```javascript
  /**
   * 第三步：为每个场景生成 TTS 配音
   * @param {Array} scenes - 场景数组
   * @returns {Promise<Array>} - 每个场景附带 ttsAudio
   */
  async generateTTS(scenes) {
    const total = scenes.length;
    for (let i = 0; i < total; i++) {
      if (this.aborted) throw new Error('已取消');
      const scene = scenes[i];
      this._emit('tts', i, total, `正在生成配音 (${i + 1}/${total}): ${scene.name}`);

      try {
        const audio = await TTSAdapter.synthesize(scene.narration, this.config.tts);
        scene.ttsAudio = {
          base64: audio.base64,
          name: `tts-scene-${i + 1}.mp3`,
          duration: audio.duration,
        };
        // 用音频时长调整场景时长
        scene.duration = Math.max(audio.duration + 1, scene.duration);
      } catch (e) {
        console.warn(`场景 ${i + 1} TTS 失败:`, e.message);
        scene.ttsAudio = null;
      }
    }
    this._emit('tts', total, total, 'TTS 配音完成');
    return scenes;
  }
```

- [ ] **Step 5: 添加时间线装配方法和主流程**

```javascript
  /**
   * 第四步：装配到时间线
   * @param {Object} script - 完整脚本（含 svgString 和 ttsAudio）
   * @param {Timeline} timeline - 时间线实例
   * @returns {Array} - 创建的场景 ID 列表
   */
  assembleTimeline(script, timeline) {
    this._emit('assemble', 0, 1, '正在装配时间线...');
    const sceneIds = [];

    for (const s of script.scenes) {
      let scene;
      if (s.svgString) {
        scene = timeline.addSVGScene(s.svgString, s.name);
      } else {
        scene = timeline.addTextScene();
      }

      timeline.updateScene(scene.id, {
        name: s.name,
        duration: s.duration,
        transition: s.transition || 'fade',
        audio: s.ttsAudio || null,
        textBlocks: [
          {
            text: s.narration,
            position: 'bottom',
            fontSize: 'medium',
            color: '#555555',
            animation: 'fade',
            delay: 0.1,
          },
        ],
      });

      sceneIds.push(scene.id);
    }

    this._emit('assemble', 1, 1, '时间线装配完成');
    return sceneIds;
  }

  /**
   * 主流程：全自动生成
   * @param {string} topic - 主题
   * @param {number} sceneCount - 场景数
   * @param {Timeline} timeline - 时间线实例
   * @returns {Promise<{script: Object, sceneIds: Array}>}
   */
  async generate(topic, sceneCount, timeline) {
    this.config = AIConfig.load();
    if (!AIConfig.isReady(this.config)) {
      throw new Error('请先配置 AI 设置（LLM 和 TTS 的 API Key）');
    }
    this.aborted = false;

    // 1. 生成脚本
    const script = await this.generateScript(topic, sceneCount);

    // 2. 生成 SVG
    await this.generateSVGs(script.scenes);

    // 3. TTS 配音
    await this.generateTTS(script.scenes);

    // 4. 装配时间线
    const sceneIds = this.assembleTimeline(script, timeline);

    return { script, sceneIds };
  }

  /**
   * 重新生成单个场景
   * @param {number} sceneIndex - 场景在脚本中的索引
   * @param {Object} sceneScript - 该场景的脚本数据
   * @param {string} sceneId - 时间线中的场景 ID
   * @param {Timeline} timeline - 时间线实例
   */
  async regenerateScene(sceneIndex, sceneScript, sceneId, timeline) {
    this.config = AIConfig.load();
    this.aborted = false;

    // 重新生成 SVG
    this._emit('svg', 0, 1, '正在重新生成 SVG...');
    sceneScript.svgString = await this._generateSVGByLLM(sceneScript.svgDescription);

    // 重新生成 TTS
    this._emit('tts', 0, 1, '正在重新生成配音...');
    try {
      const audio = await TTSAdapter.synthesize(sceneScript.narration, this.config.tts);
      sceneScript.ttsAudio = {
        base64: audio.base64,
        name: `tts-scene-${sceneIndex + 1}.mp3`,
        duration: audio.duration,
      };
      sceneScript.duration = Math.max(audio.duration + 1, sceneScript.duration);
    } catch (e) {
      sceneScript.ttsAudio = null;
    }

    // 更新时间线
    const updateProps = {
      name: sceneScript.name,
      duration: sceneScript.duration,
      audio: sceneScript.ttsAudio || null,
    };
    if (sceneScript.svgString) {
      updateProps.svgString = sceneScript.svgString;
      updateProps.type = 'svg';
    } else {
      updateProps.svgString = null;
      updateProps.type = 'text';
    }
    timeline.updateScene(sceneId, updateProps);
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add js/ai-director.js
git commit -m "feat: 添加 AI Director 编排器，实现全自动生成流程"
```

---

### Task 4: HTML — AI 设置弹窗 + AI 生成弹窗 + 审查视图

**Files:**
- Modify: `index.html`

- [ ] **Step 1: 在工具栏添加 AI 按钮**

在 `index.html` 的 `toolbar-right` div 中，`btn-bgm` 按钮之前，添加：

```html
        <button id="btn-ai-settings" class="tb-btn">⚙ AI设置</button>
        <button id="btn-ai-generate" class="tb-btn primary">🤖 AI生成</button>
```

- [ ] **Step 2: 在 template-modal 后添加 AI 设置弹窗**

在 `</div><!-- template-modal -->` 之后，`</div><!-- .app -->` 之前添加：

```html
    <!-- AI 设置弹窗 -->
    <div class="ai-modal" id="ai-settings-modal" hidden>
      <div class="ai-dialog">
        <div class="ai-header">
          <h3>AI 设置</h3>
          <button id="btn-close-ai-settings" class="tb-btn">关闭</button>
        </div>
        <div class="ai-settings-body">
          <div class="ai-section">
            <h4>LLM 配置</h4>
            <div class="setting-row">
              <label>API Base URL</label>
              <input type="text" id="ai-llm-baseurl" placeholder="https://api.openai.com/v1">
            </div>
            <div class="setting-row">
              <label>API Key</label>
              <input type="password" id="ai-llm-apikey" placeholder="sk-...">
            </div>
            <div class="setting-row">
              <label>模型</label>
              <input type="text" id="ai-llm-model" placeholder="gpt-4o">
            </div>
          </div>
          <div class="ai-section">
            <h4>TTS 配置</h4>
            <div class="setting-row">
              <label>服务商</label>
              <select id="ai-tts-provider">
                <option value="azure">Azure TTS</option>
              </select>
            </div>
            <div class="setting-row">
              <label>API Key</label>
              <input type="password" id="ai-tts-apikey" placeholder="Azure Speech Key">
            </div>
            <div class="setting-row">
              <label>Region</label>
              <input type="text" id="ai-tts-region" placeholder="eastasia">
            </div>
            <div class="setting-row">
              <label>语音</label>
              <select id="ai-tts-voice">
                <option value="zh-CN-XiaoxiaoNeural">晓晓 (女声)</option>
                <option value="zh-CN-YunxiNeural">云希 (男声)</option>
                <option value="zh-CN-YunjianNeural">云健 (男声)</option>
                <option value="zh-CN-XiaoyiNeural">晓伊 (女声)</option>
              </select>
            </div>
          </div>
          <div class="ai-actions">
            <button id="btn-test-ai" class="tb-btn">测试连接</button>
            <span id="ai-test-result"></span>
            <button id="btn-save-ai" class="tb-btn primary">保存</button>
          </div>
        </div>
      </div>
    </div>

    <!-- AI 生成弹窗 -->
    <div class="ai-modal" id="ai-generate-modal" hidden>
      <div class="ai-dialog">
        <div class="ai-header">
          <h3>AI 生成动画</h3>
          <button id="btn-close-ai-generate" class="tb-btn">关闭</button>
        </div>
        <div class="ai-generate-body" id="ai-generate-input">
          <div class="setting-row">
            <label>主题</label>
            <input type="text" id="ai-topic" placeholder="例如：讲解第一性原理">
          </div>
          <div class="setting-row">
            <label>场景数量</label>
            <select id="ai-scene-count">
              <option value="3">3</option>
              <option value="5" selected>5</option>
              <option value="7">7</option>
              <option value="10">10</option>
            </select>
          </div>
          <div class="ai-actions">
            <button id="btn-start-generate" class="tb-btn primary">开始生成</button>
          </div>
        </div>
        <!-- 进度面板 -->
        <div class="ai-progress-body" id="ai-progress-panel" hidden>
          <div class="ai-progress-item" id="prog-script">⬚ 脚本生成</div>
          <div class="ai-progress-item" id="prog-svg">⬚ SVG 生成</div>
          <div class="ai-progress-item" id="prog-tts">⬚ TTS 配音</div>
          <div class="ai-progress-item" id="prog-assemble">⬚ 时间线装配</div>
          <div class="ai-progress-bar-wrap">
            <div class="ai-progress-bar" id="ai-progress-bar"></div>
          </div>
          <div class="ai-actions">
            <button id="btn-cancel-generate" class="tb-btn">取消</button>
          </div>
        </div>
        <!-- 审查面板 -->
        <div class="ai-review-body" id="ai-review-panel" hidden>
          <div class="ai-review-scenes" id="ai-review-scenes"></div>
          <div class="ai-actions">
            <button id="btn-confirm-all" class="tb-btn primary">全部确认，进入编辑器</button>
            <button id="btn-regenerate-all" class="tb-btn">重新生成全部</button>
          </div>
        </div>
      </div>
    </div>
```

- [ ] **Step 3: 在 script 标签区添加新 JS 文件引用**

在 `index.html` 的 `<script src="js/templates.js"></script>` 之后、`<script src="js/keyframe-editor.js"></script>` 之前添加：

```html
  <script src="js/ai-config.js"></script>
  <script src="js/tts-adapter.js"></script>
  <script src="js/ai-director.js"></script>
```

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: 添加 AI 设置/生成/审查弹窗 HTML 结构"
```

---

### Task 5: CSS 样式

**Files:**
- Modify: `css/style.css`

- [ ] **Step 1: 在 style.css 末尾添加 AI 相关样式**

```css
/* ========== AI 弹窗样式 ========== */
.ai-modal {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.ai-dialog {
  background: #1e1e1e;
  border: 1px solid #3a3a3a;
  border-radius: 12px;
  width: 520px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 8px 32px rgba(0,0,0,0.4);
}
.ai-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #333;
}
.ai-header h3 {
  margin: 0;
  font-size: 16px;
  color: #e0e0e0;
}
.ai-settings-body, .ai-generate-body, .ai-progress-body, .ai-review-body {
  padding: 20px;
}
.ai-section {
  margin-bottom: 20px;
}
.ai-section h4 {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: #aaa;
  text-transform: uppercase;
  letter-spacing: 1px;
}
.ai-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
}
#ai-test-result {
  font-size: 12px;
  color: #aaa;
}

/* AI 进度 */
.ai-progress-item {
  padding: 8px 0;
  font-size: 13px;
  color: #ccc;
}
.ai-progress-item.active {
  color: #4fc3f7;
}
.ai-progress-item.done {
  color: #81c784;
}
.ai-progress-item.done::first-letter {
  /* 已通过 JS 替换图标 */
}
.ai-progress-bar-wrap {
  height: 4px;
  background: #333;
  border-radius: 2px;
  margin-top: 16px;
  overflow: hidden;
}
.ai-progress-bar {
  height: 100%;
  background: #4fc3f7;
  border-radius: 2px;
  width: 0%;
  transition: width 0.3s;
}

/* AI 审查 */
.ai-review-scenes {
  max-height: 50vh;
  overflow-y: auto;
}
.ai-review-card {
  background: #2a2a2a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  padding: 14px;
  margin-bottom: 10px;
}
.ai-review-card.warning {
  border-color: #e8c84a;
}
.ai-review-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.ai-review-card-header .scene-name {
  font-weight: 600;
  color: #e0e0e0;
  font-size: 14px;
}
.ai-review-card-header .scene-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #81c784;
  color: #1e1e1e;
}
.ai-review-card-header .scene-badge.warn {
  background: #e8c84a;
}
.ai-review-card .narration {
  font-size: 12px;
  color: #aaa;
  margin: 6px 0;
  line-height: 1.5;
}
.ai-review-card .meta {
  font-size: 11px;
  color: #777;
  display: flex;
  gap: 16px;
}
.ai-review-card .card-actions {
  margin-top: 10px;
  display: flex;
  gap: 8px;
}
.ai-review-card .card-actions button {
  font-size: 12px;
  padding: 4px 12px;
}
```

- [ ] **Step 2: Commit**

```bash
git add css/style.css
git commit -m "feat: 添加 AI 弹窗和审查视图样式"
```

---

### Task 6: app.js 集成 — AI 设置和生成流程

**Files:**
- Modify: `js/app.js`

- [ ] **Step 1: 在 app.js 的 IIFE 开头（DOM 声明区）添加 AI 相关 DOM 引用**

在 `const speedValue = document.getElementById('speed-value');` 之后添加：

```javascript
  // ---- AI DOM ----
  const btnAISettings = document.getElementById('btn-ai-settings');
  const btnAIGenerate = document.getElementById('btn-ai-generate');
  const aiSettingsModal = document.getElementById('ai-settings-modal');
  const aiGenerateModal = document.getElementById('ai-generate-modal');
  const aiGenerateInput = document.getElementById('ai-generate-input');
  const aiProgressPanel = document.getElementById('ai-progress-panel');
  const aiReviewPanel = document.getElementById('ai-review-panel');
  const aiReviewScenes = document.getElementById('ai-review-scenes');
  const aiProgressBar = document.getElementById('ai-progress-bar');

  const aiDirector = new AIDirector();
  let aiGeneratedScript = null;   // 保存生成的脚本，用于审查和重新生成
  let aiGeneratedSceneIds = null; // 保存创建的场景 ID
```

- [ ] **Step 2: 添加 AI 设置弹窗逻辑**

在 app.js 中适当位置（建议在导出相关代码之后）添加：

```javascript
  // ---- AI 设置 ----
  btnAISettings.addEventListener('click', () => {
    const config = AIConfig.load();
    document.getElementById('ai-llm-baseurl').value = config.llm.baseUrl;
    document.getElementById('ai-llm-apikey').value = config.llm.apiKey;
    document.getElementById('ai-llm-model').value = config.llm.model;
    document.getElementById('ai-tts-provider').value = config.tts.provider;
    document.getElementById('ai-tts-apikey').value = config.tts.apiKey;
    document.getElementById('ai-tts-region').value = config.tts.region;
    document.getElementById('ai-tts-voice').value = config.tts.voice;
    aiSettingsModal.hidden = false;
  });

  document.getElementById('btn-close-ai-settings').addEventListener('click', () => {
    aiSettingsModal.hidden = true;
  });

  document.getElementById('btn-save-ai').addEventListener('click', () => {
    const config = {
      llm: {
        baseUrl: document.getElementById('ai-llm-baseurl').value.trim(),
        apiKey: document.getElementById('ai-llm-apikey').value.trim(),
        model: document.getElementById('ai-llm-model').value.trim(),
      },
      tts: {
        provider: document.getElementById('ai-tts-provider').value,
        apiKey: document.getElementById('ai-tts-apikey').value.trim(),
        region: document.getElementById('ai-tts-region').value.trim(),
        voice: document.getElementById('ai-tts-voice').value,
      },
    };
    AIConfig.save(config);
    aiSettingsModal.hidden = true;
  });

  document.getElementById('btn-test-ai').addEventListener('click', async () => {
    const resultEl = document.getElementById('ai-test-result');
    resultEl.textContent = '测试中...';
    resultEl.style.color = '#aaa';

    const config = {
      llm: {
        baseUrl: document.getElementById('ai-llm-baseurl').value.trim(),
        apiKey: document.getElementById('ai-llm-apikey').value.trim(),
        model: document.getElementById('ai-llm-model').value.trim(),
      },
      tts: {
        provider: document.getElementById('ai-tts-provider').value,
        apiKey: document.getElementById('ai-tts-apikey').value.trim(),
        region: document.getElementById('ai-tts-region').value.trim(),
        voice: document.getElementById('ai-tts-voice').value,
      },
    };

    const [llmResult, ttsResult] = await Promise.all([
      AIConfig.testLLM(config.llm),
      AIConfig.testTTS(config.tts),
    ]);

    if (llmResult.ok && ttsResult.ok) {
      resultEl.textContent = 'LLM ✓  TTS ✓  连接成功';
      resultEl.style.color = '#81c784';
    } else {
      const errors = [];
      if (!llmResult.ok) errors.push(`LLM: ${llmResult.error}`);
      if (!ttsResult.ok) errors.push(`TTS: ${ttsResult.error}`);
      resultEl.textContent = errors.join('  |  ');
      resultEl.style.color = '#e57373';
    }
  });
```

- [ ] **Step 3: 添加 AI 生成流程逻辑**

```javascript
  // ---- AI 生成 ----
  btnAIGenerate.addEventListener('click', () => {
    const config = AIConfig.load();
    if (!AIConfig.isReady(config)) {
      btnAISettings.click(); // 自动打开设置
      return;
    }
    aiGenerateInput.hidden = false;
    aiProgressPanel.hidden = true;
    aiReviewPanel.hidden = true;
    aiGenerateModal.hidden = false;
  });

  document.getElementById('btn-close-ai-generate').addEventListener('click', () => {
    aiDirector.abort();
    aiGenerateModal.hidden = true;
  });

  document.getElementById('btn-cancel-generate').addEventListener('click', () => {
    aiDirector.abort();
    aiGenerateInput.hidden = false;
    aiProgressPanel.hidden = true;
  });

  function updateAIProgress(event) {
    const { stage, current, total, detail } = event;
    const stages = ['script', 'svg', 'tts', 'assemble'];
    const stageIdx = stages.indexOf(stage);

    // 更新各阶段状态文字
    const stageEls = {
      script: document.getElementById('prog-script'),
      svg: document.getElementById('prog-svg'),
      tts: document.getElementById('prog-tts'),
      assemble: document.getElementById('prog-assemble'),
    };
    const icons = { pending: '⬚', active: '⏳', done: '✅' };

    for (let i = 0; i < stages.length; i++) {
      const el = stageEls[stages[i]];
      if (i < stageIdx) {
        el.textContent = `✅ ${el.textContent.slice(2)}`;
        el.className = 'ai-progress-item done';
      } else if (i === stageIdx) {
        el.textContent = `⏳ ${stages[i] === 'script' ? '脚本生成' : stages[i] === 'svg' ? 'SVG 生成' : stages[i] === 'tts' ? 'TTS 配音' : '时间线装配'} ${current}/${total}`;
        el.className = 'ai-progress-item active';
      }
    }

    // 进度条
    const totalSteps = 4;
    const stageProgress = total > 0 ? current / total : 0;
    const overallProgress = ((stageIdx + stageProgress) / totalSteps) * 100;
    aiProgressBar.style.width = `${overallProgress}%`;
  }

  document.getElementById('btn-start-generate').addEventListener('click', async () => {
    const topic = document.getElementById('ai-topic').value.trim();
    if (!topic) return;
    const sceneCount = parseInt(document.getElementById('ai-scene-count').value);

    // 切换到进度面板
    aiGenerateInput.hidden = true;
    aiProgressPanel.hidden = false;

    // 重置进度
    document.getElementById('prog-script').textContent = '⬚ 脚本生成';
    document.getElementById('prog-svg').textContent = '⬚ SVG 生成';
    document.getElementById('prog-tts').textContent = '⬚ TTS 配音';
    document.getElementById('prog-assemble').textContent = '⬚ 时间线装配';
    aiProgressBar.style.width = '0%';

    aiDirector.onProgress(updateAIProgress);

    try {
      const result = await aiDirector.generate(topic, sceneCount, timeline);
      aiGeneratedScript = result.script;
      aiGeneratedSceneIds = result.sceneIds;

      // 切换到审查面板
      aiProgressPanel.hidden = true;
      showAIReview();
    } catch (e) {
      if (e.message === '已取消') return;
      alert(`生成失败: ${e.message}`);
      aiGenerateInput.hidden = false;
      aiProgressPanel.hidden = true;
    }
  });
```

- [ ] **Step 4: 添加审查面板逻辑**

```javascript
  function showAIReview() {
    aiReviewPanel.hidden = false;
    aiReviewScenes.innerHTML = '';

    aiGeneratedScript.scenes.forEach((s, i) => {
      const isWarning = !s.svgString;
      const card = document.createElement('div');
      card.className = `ai-review-card${isWarning ? ' warning' : ''}`;
      card.innerHTML = `
        <div class="ai-review-card-header">
          <span class="scene-name">${s.name}</span>
          <span class="scene-badge${isWarning ? ' warn' : ''}">${isWarning ? '⚠️ 文字场景' : '✅ SVG'}</span>
        </div>
        <div class="narration">${s.narration}</div>
        <div class="meta">
          <span>时长: ${s.duration.toFixed(1)}s</span>
          <span>配音: ${s.ttsAudio ? '✓' : '✗'}</span>
          <span>转场: ${s.transition}</span>
        </div>
        <div class="card-actions">
          <button class="tb-btn" data-action="regenerate" data-index="${i}">🔄 重新生成</button>
        </div>
      `;
      aiReviewScenes.appendChild(card);
    });

    // 绑定重新生成按钮
    aiReviewScenes.querySelectorAll('[data-action="regenerate"]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const idx = parseInt(e.target.dataset.index);
        const sceneScript = aiGeneratedScript.scenes[idx];
        const sceneId = aiGeneratedSceneIds[idx];

        e.target.disabled = true;
        e.target.textContent = '生成中...';

        try {
          await aiDirector.regenerateScene(idx, sceneScript, sceneId, timeline);
          showAIReview(); // 刷新审查面板
          renderTimeline();
          renderScenePanel();
        } catch (err) {
          alert(`重新生成失败: ${err.message}`);
        }
        e.target.disabled = false;
        e.target.textContent = '🔄 重新生成';
      });
    });
  }

  document.getElementById('btn-confirm-all').addEventListener('click', () => {
    aiGenerateModal.hidden = true;
    renderTimeline();
    renderScenePanel();
    if (!isPlaying) previewCurrentScene();
  });

  document.getElementById('btn-regenerate-all').addEventListener('click', () => {
    // 删除已生成的场景
    if (aiGeneratedSceneIds) {
      for (const id of aiGeneratedSceneIds) {
        timeline.removeScene(id);
      }
    }
    // 回到输入面板
    aiReviewPanel.hidden = true;
    aiGenerateInput.hidden = false;
    renderTimeline();
    renderScenePanel();
  });
```

- [ ] **Step 5: Commit**

```bash
git add js/app.js
git commit -m "feat: app.js 集成 AI 设置、生成流程和审查逻辑"
```

---

### Task 7: 集成验证

- [ ] **Step 1: 在浏览器中打开 index.html，验证以下内容**

1. 工具栏出现 "⚙ AI设置" 和 "🤖 AI生成" 按钮
2. 点击 AI 设置，弹窗正确显示，可以填写 LLM 和 TTS 配置
3. 保存配置后，重新打开设置弹窗，配置仍在
4. 未配置 API Key 时点 AI 生成，自动跳转到设置弹窗
5. 配置好后点 AI 生成，输入主题和场景数，点开始生成
6. 进度面板正确显示各阶段进度
7. 生成完成后审查面板显示所有场景卡片
8. 点击"重新生成"可以重新生成单个场景
9. 点击"全部确认"关闭弹窗，场景出现在时间线中
10. 播放动画，SVG 手绘动画和配音正常

- [ ] **Step 2: 修复发现的问题**

- [ ] **Step 3: 最终 Commit**

```bash
git add -A
git commit -m "feat: AI 全自动动画生成功能完成"
```
