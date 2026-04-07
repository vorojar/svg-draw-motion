/**
 * History - 撤销/重做管理
 *
 * 通过深拷贝 timeline.scenes 的快照来实现
 */
class History {
  constructor(maxSteps = 50) {
    this.stack = [];      // 状态快照数组
    this.index = -1;      // 当前指针
    this.maxSteps = maxSteps;
  }

  /**
   * 记录一个新状态快照（深拷贝 scenes）
   */
  push(scenes) {
    const snapshot = JSON.parse(JSON.stringify(scenes));

    // 丢弃当前指针之后的所有状态（新分支）
    if (this.index < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.index + 1);
    }

    this.stack.push(snapshot);

    // 超出最大步数时移除最旧的
    if (this.stack.length > this.maxSteps) {
      this.stack.shift();
    }

    this.index = this.stack.length - 1;
  }

  /**
   * 撤销：返回上一个状态，如果到头了返回 null
   */
  undo() {
    if (!this.canUndo()) return null;
    this.index--;
    return JSON.parse(JSON.stringify(this.stack[this.index]));
  }

  /**
   * 重做：返回下一个状态，如果到头了返回 null
   */
  redo() {
    if (!this.canRedo()) return null;
    this.index++;
    return JSON.parse(JSON.stringify(this.stack[this.index]));
  }

  canUndo() { return this.index > 0; }
  canRedo() { return this.index < this.stack.length - 1; }
}
