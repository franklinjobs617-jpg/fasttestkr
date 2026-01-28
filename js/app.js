/**
 * 反应速度测试应用程序主入口
 * 负责初始化模块系统和启动应用程序
 */

// 应用程序配置
const APP_CONFIG = {
  version: '2.0.0',
  name: '반응속도 테스트',
  debug: false, // 生产环境设为 false
  modules: [
    'DataManager',
    'TestEngine', 
    'UIManager',
    'AchievementManager',
    'LevelManager',
    'LeaderboardManager',
    'TrainingManager',
    'RecentRecordsManager'
  ]
};

// 确保在模块初始化前加载高精度计时器和数据模型
const timerScript = document.createElement('script');
timerScript.src = 'js/core/PrecisionTimer.js';
document.head.appendChild(timerScript);

const modelsScript = document.createElement('script');
modelsScript.src = 'js/models/UserModels.js';
document.head.appendChild(modelsScript);

// 게임화 시스템 모듈 로드
const achievementScript = document.createElement('script');
achievementScript.src = 'js/modules/AchievementManager.js';
document.head.appendChild(achievementScript);

const levelScript = document.createElement('script');
levelScript.src = 'js/modules/LevelManager.js';
document.head.appendChild(levelScript);

const leaderboardScript = document.createElement('script');
leaderboardScript.src = 'js/modules/LeaderboardManager.js';
document.head.appendChild(leaderboardScript);

const trainingScript = document.createElement('script');
trainingScript.src = 'js/modules/TrainingManager.js';
document.head.appendChild(trainingScript);

const recentRecordsScript = document.createElement('script');
recentRecordsScript.src = 'js/modules/RecentRecordsManager.js';
document.head.appendChild(recentRecordsScript);





/**
 * 应用程序类
 */
class ReactionTestApp {
  constructor() {
    this.moduleSystem = window.moduleSystem;
    this.isInitialized = false;
    this.startTime = performance.now();
  }

  /**
   * 初始化应用程序
   */
  async initialize() {
    try {
      console.log(`🚀 Initializing ${APP_CONFIG.name} v${APP_CONFIG.version}`);
      
      // 设置调试模式
      if (APP_CONFIG.debug) {
        this._enableDebugMode();
      }

      // 注册所有模块
      this._registerModules();
      
      // 初始化模块系统
      await this.moduleSystem.initializeModules();
      
      // 设置全局错误处理
      this._setupErrorHandling();
      
      // 设置性能监控
      this._setupPerformanceMonitoring();
      
      // 应用程序就绪
      this.isInitialized = true;
      const initTime = Math.round(performance.now() - this.startTime);
      
      console.log(`✅ Application initialized successfully in ${initTime}ms`);
      
      // 发送应用就绪事件
      this.moduleSystem.getEventBus().emit('app:ready', {
        version: APP_CONFIG.version,
        initTime,
        modules: APP_CONFIG.modules
      });
      
      // 显示欢迎消息（仅在调试模式下）
      if (APP_CONFIG.debug) {
        this._showWelcomeMessage();
      }
      
    } catch (error) {
      console.error('❌ Failed to initialize application:', error);
      this._handleInitializationError(error);
    }
  }

  /**
   * 获取应用程序信息
   */
  getAppInfo() {
    return {
      ...APP_CONFIG,
      isInitialized: this.isInitialized,
      moduleSystem: this.moduleSystem,
      modules: this.moduleSystem ? Array.from(this.moduleSystem.modules.keys()) : []
    };
  }

  /**
   * 获取模块实例
   * @param {string} moduleName - 模块名称
   */
  getModule(moduleName) {
    if (!this.isInitialized) {
      throw new Error('Application not initialized');
    }
    return this.moduleSystem.getModule(moduleName);
  }

  /**
   * 销毁应用程序
   */
  async destroy() {
    console.log('🔄 Destroying application...');
    
    if (this.moduleSystem) {
      await this.moduleSystem.destroy();
    }
    
    this.isInitialized = false;
    console.log('✅ Application destroyed');
  }

  /**
   * 注册所有模块
   * @private
   */
  _registerModules() {
    console.log('📦 Registering modules...');
    
    // 注册数据管理模块（无依赖）
    this.moduleSystem.registerModule('DataManager', DataManager, []);
    
    // 注册测试引擎模块（依赖数据管理）
    this.moduleSystem.registerModule('TestEngine', TestEngine, ['DataManager']);
    
    // 注册UI管理模块（依赖测试引擎和数据管理）
    this.moduleSystem.registerModule('UIManager', UIManager, ['TestEngine', 'DataManager']);
    
    // 게임화 시스템 모듈 등록
    this.moduleSystem.registerModule('AchievementManager', AchievementManager, ['DataManager']);
    this.moduleSystem.registerModule('LevelManager', LevelManager, ['DataManager']);
    this.moduleSystem.registerModule('LeaderboardManager', LeaderboardManager, ['DataManager', 'AchievementManager']);
    this.moduleSystem.registerModule('TrainingManager', TrainingManager, ['DataManager', 'AchievementManager']);
    this.moduleSystem.registerModule('RecentRecordsManager', RecentRecordsManager, ['DataManager']);

    
    console.log(`📦 Registered ${APP_CONFIG.modules.length} modules`);
  }

  /**
   * 启用调试模式
   * @private
   */
  _enableDebugMode() {
    console.log('🐛 Debug mode enabled');
    
    // 添加调试样式
    document.documentElement.classList.add('debug-mode');
    
    // 暴露调试接口到全局
    window.app = this;
    window.debug = {
      getModule: (name) => this.getModule(name),
      getConfig: () => this.moduleSystem.getConfig(),
      getEventBus: () => this.moduleSystem.getEventBus(),
      clearData: () => this.getModule('DataManager').clearAllData(),
      exportData: () => this.getModule('DataManager').exportData(),
      showStats: () => console.table(this.getModule('DataManager').getStatistics())
    };
    
    // 添加调试信息到页面
    this._addDebugInfo();
  }

  /**
   * 设置错误处理
   * @private
   */
  _setupErrorHandling() {
    // 全局错误处理
    window.addEventListener('error', (event) => {
      console.error('Global error:', event.error);
      this._handleError(event.error, 'global');
    });
    
    // Promise 错误处理
    window.addEventListener('unhandledrejection', (event) => {
      console.error('Unhandled promise rejection:', event.reason);
      this._handleError(event.reason, 'promise');
    });
    
    // 模块错误处理
    this.moduleSystem.getEventBus().on('module:error', (error) => {
      console.error('Module error:', error);
      this._handleError(error, 'module');
    });
  }

  /**
   * 设置性能监控
   * @private
   */
  _setupPerformanceMonitoring() {
    if (!this.moduleSystem.getConfig().get('system.performanceMonitoring')) {
      return;
    }

    // 监控内存使用
    if ('memory' in performance) {
      setInterval(() => {
        const memory = performance.memory;
        if (memory.usedJSHeapSize > memory.jsHeapSizeLimit * 0.9) {
          console.warn('⚠️ High memory usage detected');
        }
      }, 30000); // 每30秒检查一次
    }

    // 监控帧率
    let frameCount = 0;
    let lastTime = performance.now();
    
    const checkFrameRate = () => {
      frameCount++;
      const currentTime = performance.now();
      
      if (currentTime - lastTime >= 1000) {
        const fps = Math.round(frameCount * 1000 / (currentTime - lastTime));
        
        if (fps < 30) {
          console.warn(`⚠️ Low frame rate detected: ${fps} FPS`);
        }
        
        frameCount = 0;
        lastTime = currentTime;
      }
      
      requestAnimationFrame(checkFrameRate);
    };
    
    requestAnimationFrame(checkFrameRate);
  }

  /**
   * 处理错误
   * @private
   */
  _handleError(error, source) {
    // 记录错误
    const errorInfo = {
      message: error.message || error,
      stack: error.stack,
      source,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href
    };
    
    // 在调试模式下显示详细错误
    if (APP_CONFIG.debug) {
      console.group('🚨 Error Details');
      console.error('Error:', error);
      console.table(errorInfo);
      console.groupEnd();
    }
    
    // 发送错误事件
    this.moduleSystem.getEventBus().emit('app:error', errorInfo);
    
    // 在生产环境中，可以发送错误到监控服务
    if (!APP_CONFIG.debug) {
      this._reportError(errorInfo);
    }
  }

  /**
   * 处理初始化错误
   * @private
   */
  _handleInitializationError(error) {
    // 显示用户友好的错误消息
    const errorContainer = document.createElement('div');
    errorContainer.className = 'fixed inset-0 bg-red-50 flex items-center justify-center z-50';
    errorContainer.innerHTML = `
      <div class="bg-white p-8 rounded-xl shadow-lg max-w-md text-center">
        <div class="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <i class="fa-solid fa-exclamation-triangle text-2xl text-red-600"></i>
        </div>
        <h2 class="text-xl font-bold text-slate-900 mb-2">초기화 오류</h2>
        <p class="text-slate-600 mb-4">애플리케이션을 시작하는 중 오류가 발생했습니다.</p>
        <button onclick="window.location.reload()" class="bg-red-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-red-700 transition-colors">
          페이지 새로고침
        </button>
      </div>
    `;
    
    document.body.appendChild(errorContainer);
  }

  /**
   * 报告错误到监控服务
   * @private
   */
  _reportError(errorInfo) {
    // 这里可以集成错误监控服务，如 Sentry, LogRocket 等
    // 目前只是存储到本地
    try {
      const errors = JSON.parse(localStorage.getItem('app_errors') || '[]');
      errors.push(errorInfo);
      
      // 只保留最近50个错误
      if (errors.length > 50) {
        errors.splice(0, errors.length - 50);
      }
      
      localStorage.setItem('app_errors', JSON.stringify(errors));
    } catch (e) {
      console.error('Failed to store error:', e);
    }
  }

  /**
   * 显示欢迎消息
   * @private
   */
  _showWelcomeMessage() {
    console.group('🎮 반응속도 테스트 Debug Console');
    console.log('Available debug commands:');
    console.log('- debug.getModule(name) - Get module instance');
    console.log('- debug.getConfig() - Get configuration');
    console.log('- debug.clearData() - Clear all user data');
    console.log('- debug.exportData() - Export user data');
    console.log('- debug.showStats() - Show statistics');
    console.groupEnd();
  }

  /**
   * 添加调试信息到页面
   * @private
   */
  _addDebugInfo() {
    const debugPanel = document.createElement('div');
    debugPanel.id = 'debug-panel';
    debugPanel.className = 'fixed bottom-4 left-4 bg-black/80 text-white p-3 rounded-lg text-xs font-mono z-50';
    debugPanel.innerHTML = `
      <div>Debug Mode | v${APP_CONFIG.version}</div>
      <div>Modules: ${APP_CONFIG.modules.length}</div>
      <div>Init: ${Math.round(performance.now() - this.startTime)}ms</div>
    `;
    
    document.body.appendChild(debugPanel);
    
    // 点击切换显示/隐藏
    debugPanel.addEventListener('click', () => {
      debugPanel.style.opacity = debugPanel.style.opacity === '0.3' ? '1' : '0.3';
    });
  }
}

/**
 * 应用程序启动函数
 */
async function startApp() {
  // 等待DOM加载完成
  if (document.readyState === 'loading') {
    await new Promise(resolve => {
      document.addEventListener('DOMContentLoaded', resolve);
    });
  }

  // 创建并启动应用程序
  const app = new ReactionTestApp();
  await app.initialize();
  
  // 暴露应用实例到全局（用于调试）
  window.reactionTestApp = app;
  
  return app;
}

// 自动启动应用程序
startApp().catch(error => {
  console.error('Failed to start application:', error);
});

// 导出应用程序类
window.ReactionTestApp = ReactionTestApp;