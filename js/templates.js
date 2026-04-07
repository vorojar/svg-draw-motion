/**
 * Templates - 预置科普视频模板
 *
 * 每个模板定义一组场景结构，一键生成完整时间线
 */
const Templates = {
  list: [
    {
      id: 'concept-explain',
      name: '概念解释',
      description: '经典三段式：提出问题 → 图解原理 → 总结要点',
      icon: '💡',
      scenes: [
        { type: 'text', name: '引入问题', title: '你知道__是什么吗？', subtitle: '让我们一起来了解', duration: 4, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
        { type: 'svg', name: '原理图解', title: '', subtitle: '', duration: 10, textDelay: 0.8, bgColor: '#f0ece7', transition: 'fade', svgPlaceholder: true },
        { type: 'text', name: '总结要点', title: '核心要点', subtitle: '1. __ 2. __ 3. __', duration: 5, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
      ]
    },
    {
      id: 'compare-analysis',
      name: '对比分析',
      description: '对比两个概念：A 是什么 → B 是什么 → 异同总结',
      icon: '⚖️',
      scenes: [
        { type: 'text', name: '引入对比', title: 'A vs B', subtitle: '它们到底有什么区别？', duration: 3, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
        { type: 'svg', name: '概念 A', title: '概念 A', subtitle: '核心特征说明', duration: 8, textDelay: 0.7, bgColor: '#f0ece7', transition: 'wipe' },
        { type: 'svg', name: '概念 B', title: '概念 B', subtitle: '核心特征说明', duration: 8, textDelay: 0.7, bgColor: '#f0ece7', transition: 'wipe' },
        { type: 'text', name: '异同总结', title: '关键区别', subtitle: 'A 侧重__，B 侧重__', duration: 5, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
      ]
    },
    {
      id: 'process-flow',
      name: '流程讲解',
      description: '分步骤讲解一个过程：概述 → 步骤1 → 步骤2 → 步骤3 → 总结',
      icon: '🔄',
      scenes: [
        { type: 'text', name: '流程概述', title: '__的完整过程', subtitle: '分 3 个关键步骤', duration: 3, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
        { type: 'svg', name: '步骤 1', title: '第一步：__', subtitle: '', duration: 8, textDelay: 0.7, bgColor: '#f0ece7', transition: 'slide' },
        { type: 'svg', name: '步骤 2', title: '第二步：__', subtitle: '', duration: 8, textDelay: 0.7, bgColor: '#f0ece7', transition: 'slide' },
        { type: 'svg', name: '步骤 3', title: '第三步：__', subtitle: '', duration: 8, textDelay: 0.7, bgColor: '#f0ece7', transition: 'slide' },
        { type: 'text', name: '总结', title: '流程回顾', subtitle: '步骤1 → 步骤2 → 步骤3', duration: 4, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
      ]
    },
    {
      id: 'timeline-history',
      name: '时间线叙事',
      description: '按时间顺序讲述发展历程',
      icon: '📅',
      scenes: [
        { type: 'text', name: '开场', title: '__的发展历程', subtitle: '从__到__', duration: 3, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
        { type: 'svg', name: '阶段 1', title: '19XX年', subtitle: '起源与萌芽', duration: 8, textDelay: 0.7, bgColor: '#f5f0eb', transition: 'wipe' },
        { type: 'svg', name: '阶段 2', title: '19XX年', subtitle: '快速发展', duration: 8, textDelay: 0.7, bgColor: '#eae5e0', transition: 'wipe' },
        { type: 'svg', name: '阶段 3', title: '20XX年', subtitle: '成熟与创新', duration: 8, textDelay: 0.7, bgColor: '#e5e0db', transition: 'wipe' },
        { type: 'text', name: '展望', title: '未来趋势', subtitle: '__将走向何方？', duration: 4, textDelay: 0.1, bgColor: '#f0ece7', transition: 'zoom' },
      ]
    },
    {
      id: 'quick-intro',
      name: '快速介绍',
      description: '60 秒快速科普：一句话引入 → 图解 → 一句话总结',
      icon: '⚡',
      scenes: [
        { type: 'text', name: '一句话', title: '__，其实很简单', subtitle: '', duration: 2, textDelay: 0.05, bgColor: '#f0ece7', transition: 'zoom' },
        { type: 'svg', name: '图解', title: '', subtitle: '', duration: 6, textDelay: 0.8, bgColor: '#f0ece7', transition: 'fade', svgPlaceholder: true },
        { type: 'text', name: '收尾', title: '现在你懂了吧？', subtitle: '关注获取更多科普', duration: 2, textDelay: 0.1, bgColor: '#f0ece7', transition: 'fade' },
      ]
    },
  ],

  /**
   * 应用模板到 timeline
   * @param {string} templateId
   * @param {Timeline} timeline
   */
  apply(templateId, timeline) {
    const template = this.list.find(t => t.id === templateId);
    if (!template) return;

    // 清空现有场景
    while (timeline.scenes.length > 0) {
      timeline.removeScene(timeline.scenes[0].id);
    }

    // 添加模板场景
    template.scenes.forEach(sceneDef => {
      let scene;
      if (sceneDef.type === 'text') {
        scene = timeline.addTextScene();
      } else {
        // SVG 场景先用占位 SVG
        scene = timeline.addSVGScene(this._placeholderSVG(), sceneDef.name);
      }

      timeline.updateScene(scene.id, {
        name: sceneDef.name,
        title: sceneDef.title || '',
        subtitle: sceneDef.subtitle || '',
        duration: sceneDef.duration,
        textDelay: sceneDef.textDelay,
        bgColor: sceneDef.bgColor || '#f0ece7',
        transition: sceneDef.transition || 'fade',
      });
    });
  },

  /**
   * 占位 SVG（提示用户替换）
   */
  _placeholderSVG() {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">' +
      '<rect x="20" y="20" width="160" height="160" rx="12" fill="none" stroke="#ccc" stroke-width="2" stroke-dasharray="8 4"/>' +
      '<path d="M70 100 L90 80 L110 100 L130 70" fill="none" stroke="#aaa" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="75" cy="75" r="12" fill="none" stroke="#aaa" stroke-width="2.5"/>' +
      '<path d="M60 140 L140 140" fill="none" stroke="#ccc" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M70 155 L130 155" fill="none" stroke="#ccc" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>';
  }
};
