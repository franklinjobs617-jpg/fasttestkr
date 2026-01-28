/**
 * 测试引擎模块 - 核心反应速度测试逻辑
 */
class TestEngine extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 测试状态
    this.state = 'idle'; // idle, waiting, ready, result
    this.timer = new PrecisionTimer(); // 使用高精度计时器
    this.timeout = null;
    this.scores = [];
    this.currentRound = 0;
    this.maxRounds = 5;
    
    // UI元素引用
    this.elements = {};
    
    // 测试配置
    this.testConfig = {
      minDelay: 1000,
      maxDelay: 3000,
      maxRounds: 5
    };

    // 状态配置
    this.stateConfig = {
      idle: {
        bg: 'bg-slate-800',
        title: '테스트 시작',
        subtitle: '화면을 클릭하면 시작합니다',
        icon: '<i class="fa-solid fa-bolt"></i>',
        iconClass: 'text-6xl md:text-7xl mb-6 text-blue-500 animate-bounce-slight transition-colors duration-200'
      },
      waiting: {
        bg: 'bg-red-600',
        title: '준비...',
        subtitle: '초록색이 되면 클릭하세요',
        icon: '<i class="fa-solid fa-hourglass-half"></i>',
        iconClass: 'text-6xl md:text-7xl mb-6 text-white animate-pulse'
      },
      ready: {
        bg: 'bg-green-500',
        title: '클릭!',
        subtitle: '지금 클릭하세요!',
        icon: '<i class="fa-solid fa-mouse-pointer"></i>',
        iconClass: 'text-6xl md:text-7xl mb-6 text-white animate-bounce'
      },
      early: {
        bg: 'bg-red-600',
        title: '너무 빨라요!',
        subtitle: '초록색이 된 후에 클릭하세요',
        icon: '<i class="fa-solid fa-exclamation-triangle"></i>',
        iconClass: 'text-6xl md:text-7xl mb-6 text-white animate-pulse'
      },
      result: {
        bg: 'bg-blue-600',
        title: '완료!',
        subtitle: '결과를 확인하세요',
        icon: '<i class="fa-solid fa-flag-checkered"></i>',
        iconClass: 'text-6xl md:text-7xl mb-6 text-white'
      }
    };
  }

  async initialize() {
    await super.initialize();
    
    this.log('log', 'Initializing TestEngine');
    
    // 获取UI元素引用
    this._initializeElements();
    
    // 绑定事件监听器
    this._bindEvents();
    
    // 加载配置
    this._loadConfig();
    
    // 初始化UI状态
    this._setUIState('idle');
    
    this.log('log', 'TestEngine initialized successfully');
  }

  /**
   * 开始新的测试
   */
  startTest() {
    if (this.state !== 'idle' && this.state !== 'result' && this.state !== 'early') {
      return;
    }

    this.log('log', 'Starting new test');
    
    // 重置测试数据
    this.scores = [];
    this.currentRound = 0;
    
    // 开始第一轮
    this._startRound();
    
    // 发送测试开始事件
    this.emit('test:started', {
      maxRounds: this.maxRounds,
      config: this.testConfig
    });
  }

  /**
   * 停止当前测试
   */
  stopTest() {
    this.log('log', 'Stopping test');
    
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    
    this._setUIState('idle');
    this._updateStats();
    
    this.emit('test:stopped', {
      scores: this.scores,
      round: this.currentRound
    });
  }

  /**
   * 重置测试
   */
  resetTest() {
    this.log('log', 'Resetting test');
    
    this.stopTest();
    this.scores = [];
    this.currentRound = 0;
    this._updateStats();
    
    this.emit('test:reset');
  }

  /**
   * 获取测试结果
   * @returns {Object} 测试结果对象
   */
  getResults() {
    if (this.scores.length === 0) {
      return null;
    }

    const average = this.scores.reduce((sum, score) => sum + score, 0) / this.scores.length;
    const best = Math.min(...this.scores);
    const worst = Math.max(...this.scores);
    const consistency = this._calculateConsistency();
    const tier = this._calculateTier(average);

    return {
      scores: [...this.scores],
      average: Math.round(average),
      best,
      worst,
      consistency,
      tier,
      totalRounds: this.scores.length,
      completedAt: new Date().toISOString()
    };
  }

  /**
   * 设置测试配置
   * @param {Object} config - 配置对象
   */
  setConfig(config) {
    this.testConfig = { ...this.testConfig, ...config };
    this.maxRounds = this.testConfig.maxRounds;
    
    this.log('log', 'Test config updated', this.testConfig);
    this.emit('test:configChanged', this.testConfig);
  }

  /**
   * 获取当前测试状态
   * @returns {Object} 状态对象
   */
  getState() {
    return {
      state: this.state,
      currentRound: this.currentRound,
      maxRounds: this.maxRounds,
      scores: [...this.scores],
      isActive: this.state === 'waiting' || this.state === 'ready'
    };
  }

  /**
   * 初始化UI元素引用
   * @private
   */
  _initializeElements() {
    this.elements = {
      box: this.$('#reaction-box'),
      boxBg: this.$('#box-bg'),
      boxTitle: this.$('#box-title'),
      boxSubtitle: this.$('#box-subtitle'),
      boxIcon: this.$('#box-icon'),
      statCurrent: this.$('#stat-current'),
      statAvg: this.$('#stat-avg'),
      statCountBadge: this.$('#stat-count-badge'),
      btnRestart: this.$('#btn-restart'),
      controlsContainer: this.$('#controls-container')
    };

    // 验证必需的元素是否存在
    const missingElements = Object.entries(this.elements)
      .filter(([key, element]) => !element)
      .map(([key]) => key);

    if (missingElements.length > 0) {
      this.log('error', 'Missing required UI elements', missingElements);
      throw new Error(`Missing UI elements: ${missingElements.join(', ')}`);
    }
  }

  /**
   * 绑定事件监听器
   * @private
   */
  _bindEvents() {
    // 主测试区域点击事件
    this.addEventListeners(this.elements.box, {
      'mousedown': this._handleClick,
      'touchstart': (e) => {
        e.preventDefault();
        this._handleClick();
      }
    });

    // 重新开始按钮
    if (this.elements.btnRestart) {
      this.elements.btnRestart.addEventListener('click', () => {
        this.resetTest();
      });
    }

    // 监听系统事件
    this.on('system:configChanged', (config) => {
      this._loadConfig();
    });
  }

  /**
   * 加载配置
   * @private
   */
  _loadConfig() {
    const systemConfig = this.getConfig('system');
    if (systemConfig) {
      this.setConfig({
        maxRounds: systemConfig.maxTestRounds || 5
      });
    }
  }

  /**
   * 处理点击事件
   * @private
   */
  _handleClick() {
    const currentTime = performance.now();
    
    this.log('log', `Click handled in state: ${this.state}`);

    switch (this.state) {
      case 'idle':
      case 'result':
      case 'early':
        if (this.scores.length >= this.maxRounds) {
          this.resetTest();
        } else {
          this._startRound();
        }
        break;

      case 'waiting':
        // 用户点击太早
        if (this.timeout) {
          clearTimeout(this.timeout);
          this.timeout = null;
        }
        this._setUIState('early');
        
        // 2秒后回到idle状态
        setTimeout(() => {
          if (this.state === 'early') {
            this._setUIState('idle');
          }
        }, 2000);
        
        this.emit('test:earlyClick', { round: this.currentRound });
        break;

      case 'ready':
        // 使用高精度计时器停止计时并获取反应时间
        const reactionTime = Math.round(this.timer.stop());
        this.scores.push(reactionTime);
        this.currentRound++;
        
        this.log('log', `Reaction time recorded: ${reactionTime}ms`);
        
        // 发送单轮完成事件
        this.emit('test:roundCompleted', {
          round: this.currentRound,
          reactionTime,
          scores: [...this.scores]
        });

        // 更新统计信息
        this._updateStats();

        // 检查是否完成所有轮次
        if (this.scores.length >= this.maxRounds) {
          this._finishTest();
        } else {
          // 显示当前轮次结果
          this._showRoundResult(reactionTime);
        }
        break;
    }
  }

  /**
   * 开始新一轮测试
   * @private
   */
  _startRound() {
    this.log('log', `Starting round ${this.currentRound + 1}`);
    
    this._setUIState('waiting');
    
    // 随机延迟后显示绿色
    const delay = Math.random() * (this.testConfig.maxDelay - this.testConfig.minDelay) + this.testConfig.minDelay;
    
    this.timeout = setTimeout(() => {
      if (this.state === 'waiting') {
        this._setUIState('ready');
        this.timer.start(); // 启动高精度计时器
        
        this.emit('test:roundReady', {
          round: this.currentRound + 1,
          delay
        });
      }
    }, delay);
  }

  /**
   * 显示单轮结果
   * @private
   */
  _showRoundResult(reactionTime) {
    const config = this.stateConfig.idle;
    
    this.elements.boxTitle.innerText = `${reactionTime}ms`;
    this.elements.boxSubtitle.innerText = '클릭하여 다음 라운드';
    this.elements.boxIcon.innerHTML = '<i class="fa-solid fa-clock"></i>';
    this.elements.boxIcon.className = 'text-6xl md:text-7xl mb-6 text-white';
    
    this.state = 'idle';
    
    // 3秒后自动开始下一轮（如果用户没有点击）
    setTimeout(() => {
      if (this.state === 'idle' && this.scores.length < this.maxRounds) {
        this._startRound();
      }
    }, 3000);
  }

  /**
   * 完成测试
   * @private
   */
  _finishTest() {
    this.log('log', 'Test completed');
    
    this._setUIState('result');
    
    const results = this.getResults();
    
    // 保存最佳成绩
    this._saveHighScore(results.average);
    
    // 显示控制按钮
    if (this.elements.controlsContainer) {
      this.elements.controlsContainer.classList.remove('hidden');
    }
    
    // 发送测试完成事件
    this.emit('test:completed', results);
  }

  /**
   * 设置UI状态
   * @private
   */
  _setUIState(newState) {
    if (!this.stateConfig[newState]) {
      this.log('error', `Invalid state: ${newState}`);
      return;
    }

    this.state = newState;
    const config = this.stateConfig[newState];

    // 移除旧的背景类
    this.elements.boxBg.className = this.elements.boxBg.className
      .replace(/bg-\w+-\d+/g, '')
      .trim();
    
    // 添加新的背景类
    this.elements.boxBg.classList.add(config.bg);

    // 更新文本和图标
    this.elements.boxTitle.innerText = config.title;
    this.elements.boxSubtitle.innerText = config.subtitle;
    this.elements.boxIcon.innerHTML = config.icon;
    this.elements.boxIcon.className = config.iconClass;

    this.log('log', `UI state changed to: ${newState}`);
    this.emit('test:stateChanged', { state: newState, config });
  }

  /**
   * 更新统计信息
   * @private
   */
  _updateStats() {
    const avg = this.scores.length > 0 
      ? Math.floor(this.scores.reduce((a, b) => a + b, 0) / this.scores.length)
      : 0;

    const current = this.scores.length > 0 ? this.scores[this.scores.length - 1] : 0;

    // 更新UI
    if (this.elements.statCurrent) {
      this.elements.statCurrent.innerText = current > 0 ? `${current}ms` : '-';
    }
    
    if (this.elements.statAvg) {
      this.elements.statAvg.innerText = avg > 0 ? `${avg}ms` : '-';
    }
    
    if (this.elements.statCountBadge) {
      const remaining = this.maxRounds - this.scores.length;
      this.elements.statCountBadge.innerText = remaining > 0 ? `${remaining}회 남음` : 'Ready';
    }

    // 发送统计更新事件
    this.emit('test:statsUpdated', {
      current,
      average: avg,
      remaining: this.maxRounds - this.scores.length,
      scores: [...this.scores]
    });
  }

  /**
   * 计算一致性分数
   * @private
   */
  _calculateConsistency() {
    if (this.scores.length < 2) return 100;

    const avg = this.scores.reduce((sum, score) => sum + score, 0) / this.scores.length;
    const variance = this.scores.reduce((sum, score) => sum + Math.pow(score - avg, 2), 0) / this.scores.length;
    const standardDeviation = Math.sqrt(variance);
    
    // 一致性分数：标准差越小，一致性越高
    return Math.max(0, Math.min(100, 100 - (standardDeviation / avg) * 100));
  }

  /**
   * 计算等级
   * @private
   */
  _calculateTier(average) {
    if (average <= 150) return 'CHALLENGER';
    if (average <= 180) return 'GRANDMASTER';
    if (average <= 220) return 'DIAMOND';
    if (average <= 260) return 'PLATINUM';
    if (average <= 300) return 'GOLD';
    if (average <= 350) return 'SILVER';
    return 'BRONZE';
  }

  /**
   * 保存最佳成绩
   * @private
   */
  _saveHighScore(average) {
    try {
      const currentHigh = localStorage.getItem('reactionHighScore');
      
      if (!currentHigh || average < parseInt(currentHigh)) {
        localStorage.setItem('reactionHighScore', average.toString());
        
        // 更新页面显示
        const scoreDisplay = this.$('#high-score');
        if (scoreDisplay) {
          scoreDisplay.innerText = `${average}ms`;
        }
        
        this.emit('test:newHighScore', { score: average, previous: currentHigh });
        this.log('log', `New high score: ${average}ms`);
      }
    } catch (error) {
      this.log('error', 'Failed to save high score', error);
    }
  }
}

// 注册模块
window.TestEngine = TestEngine;