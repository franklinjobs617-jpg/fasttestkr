/**
 * 高精度计时器类 - 使用performance.now()确保毫秒级精度
 */
class PrecisionTimer {
  constructor() {
    this.startTime = null;
    this.endTime = null;
    this.isRunning = false;
  }

  /**
   * 开始计时
   */
  start() {
    this.startTime = performance.now();
    this.isRunning = true;
    this.endTime = null;
  }

  /**
   * 停止计时
   * @returns {number} 计时结果（毫秒）
   */
  stop() {
    if (this.startTime === null) {
      throw new Error('Timer not started');
    }
    
    this.endTime = performance.now();
    this.isRunning = false;
    
    return this.getElapsed();
  }

  /**
   * 获取已过去的时间
   * @returns {number} 已过去的时间（毫秒）
   */
  getElapsed() {
    if (this.startTime === null) {
      return 0;
    }
    
    if (this.isRunning) {
      return performance.now() - this.startTime;
    }
    
    return this.endTime - this.startTime;
  }

  /**
   * 重置计时器
   */
  reset() {
    this.startTime = null;
    this.endTime = null;
    this.isRunning = false;
  }

  /**
   * 检查计时器是否正在运行
   * @returns {boolean} 是否正在运行
   */
  running() {
    return this.isRunning;
  }
}

/**
 * 计时精度校准工具
 */
class TimerCalibrator {
  /**
   * 执行计时精度校准
   * @param {number} iterations 校准迭代次数
   * @returns {Promise<Object>} 校准结果
   */
  static async calibrate(iterations = 10) {
    const results = [];
    
    for (let i = 0; i < iterations; i++) {
      const timer = new PrecisionTimer();
      
      // 测量一个非常短的操作所需的时间
      timer.start();
      // 空操作，仅用于测量计时器本身的开销
      const dummy = 1 + 1;
      timer.stop();
      
      results.push(timer.getElapsed());
    }
    
    // 计算平均计时开销
    const averageOverhead = results.reduce((a, b) => a + b, 0) / results.length;
    
    return {
      averageOverhead: parseFloat(averageOverhead.toFixed(6)),
      minOverhead: Math.min(...results),
      maxOverhead: Math.max(...results),
      sampleSize: iterations,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 获取系统计时器精度信息
   * @returns {Object} 精度信息
   */
  static getTimerResolution() {
    const samples = 1000;
    const diffs = [];
    let lastTime = performance.now();
    
    for (let i = 0; i < samples; i++) {
      const time = performance.now();
      diffs.push(time - lastTime);
      lastTime = time;
    }
    
    // 过滤掉0值，因为它们可能是由于采样过快导致的
    const positiveDiffs = diffs.filter(diff => diff > 0);
    
    return {
      theoreticalResolution: 0.001, // performance.now() 返回毫秒，精度理论上为微秒级
      measuredMinResolution: positiveDiffs.length > 0 ? Math.min(...positiveDiffs) : 0,
      measuredAverageResolution: positiveDiffs.length > 0 
        ? positiveDiffs.reduce((a, b) => a + b, 0) / positiveDiffs.length 
        : 0,
      sampleSize: samples
    };
  }
}

// 导出类
window.PrecisionTimer = PrecisionTimer;
window.TimerCalibrator = TimerCalibrator;