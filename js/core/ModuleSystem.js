/**
 * 核心模块系统 - 管理所有功能模块的加载、通信和生命周期
 */
class ModuleSystem {
  constructor() {
    this.modules = new Map();
    this.eventBus = new EventBus();
    this.config = new ConfigManager();
    this.isInitialized = false;
  }

  /**
   * 注册模块
   * @param {string} name - 模块名称
   * @param {Object} moduleClass - 模块类
   * @param {Object} dependencies - 依赖的其他模块
   */
  registerModule(name, moduleClass, dependencies = []) {
    if (this.modules.has(name)) {
      console.warn(`Module ${name} is already registered`);
      return;
    }

    this.modules.set(name, {
      class: moduleClass,
      instance: null,
      dependencies,
      initialized: false
    });

    console.log(`Module ${name} registered`);
  }

  /**
   * 初始化所有模块
   */
  async initializeModules() {
    if (this.isInitialized) {
      console.warn('ModuleSystem already initialized');
      return;
    }

    // 按依赖顺序初始化模块
    const initOrder = this._resolveDependencies();
    
    for (const moduleName of initOrder) {
      await this._initializeModule(moduleName);
    }

    this.isInitialized = true;
    this.eventBus.emit('system:initialized');
    console.log('All modules initialized successfully');
  }

  /**
   * 获取模块实例
   * @param {string} name - 模块名称
   * @returns {Object} 模块实例
   */
  getModule(name) {
    const module = this.modules.get(name);
    if (!module || !module.instance) {
      throw new Error(`Module ${name} not found or not initialized`);
    }
    return module.instance;
  }

  /**
   * 获取事件总线
   * @returns {EventBus} 事件总线实例
   */
  getEventBus() {
    return this.eventBus;
  }

  /**
   * 获取配置管理器
   * @returns {ConfigManager} 配置管理器实例
   */
  getConfig() {
    return this.config;
  }

  /**
   * 解析模块依赖关系，返回初始化顺序
   * @private
   */
  _resolveDependencies() {
    const resolved = [];
    const resolving = new Set();

    const resolve = (name) => {
      if (resolved.includes(name)) return;
      if (resolving.has(name)) {
        throw new Error(`Circular dependency detected: ${name}`);
      }

      resolving.add(name);
      const module = this.modules.get(name);
      
      if (module && module.dependencies) {
        for (const dep of module.dependencies) {
          resolve(dep);
        }
      }

      resolving.delete(name);
      resolved.push(name);
    };

    for (const moduleName of this.modules.keys()) {
      resolve(moduleName);
    }

    return resolved;
  }

  /**
   * 初始化单个模块
   * @private
   */
  async _initializeModule(name) {
    const module = this.modules.get(name);
    if (!module || module.initialized) return;

    try {
      // 创建模块实例
      module.instance = new module.class(this);
      
      // 调用模块的初始化方法
      if (typeof module.instance.initialize === 'function') {
        await module.instance.initialize();
      }

      module.initialized = true;
      this.eventBus.emit('module:initialized', { name, instance: module.instance });
      console.log(`Module ${name} initialized`);
    } catch (error) {
      console.error(`Failed to initialize module ${name}:`, error);
      throw error;
    }
  }

  /**
   * 销毁所有模块
   */
  async destroy() {
    for (const [name, module] of this.modules) {
      if (module.instance && typeof module.instance.destroy === 'function') {
        try {
          await module.instance.destroy();
        } catch (error) {
          console.error(`Error destroying module ${name}:`, error);
        }
      }
    }

    this.modules.clear();
    this.eventBus.removeAllListeners();
    this.isInitialized = false;
  }
}

/**
 * 事件总线 - 模块间通信
 */
class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  /**
   * 监听事件
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  /**
   * 监听事件（只触发一次）
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  once(event, callback) {
    const onceCallback = (...args) => {
      callback(...args);
      this.off(event, onceCallback);
    };
    this.on(event, onceCallback);
  }

  /**
   * 移除事件监听
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  off(event, callback) {
    if (!this.listeners.has(event)) return;
    
    const callbacks = this.listeners.get(event);
    const index = callbacks.indexOf(callback);
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  /**
   * 触发事件
   * @param {string} event - 事件名称
   * @param {*} data - 事件数据
   */
  emit(event, data) {
    if (!this.listeners.has(event)) return;
    
    const callbacks = this.listeners.get(event);
    callbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in event callback for ${event}:`, error);
      }
    });
  }

  /**
   * 移除所有监听器
   */
  removeAllListeners() {
    this.listeners.clear();
  }
}

/**
 * 配置管理器 - 管理功能开关和A/B测试
 */
class ConfigManager {
  constructor() {
    this.config = {
      // 功能开关
      features: {
        achievements: true,
        leaderboard: true,
        socialFeatures: false, // A/B测试中
        advancedAnalytics: true,
        multiplayerMode: false,
        aiCoach: false
      },
      
      // A/B测试配置
      experiments: {
        newUIDesign: {
          enabled: true,
          variant: this._getABTestVariant('newUIDesign', ['A', 'B']),
          percentage: 50
        },
        gamificationLevel: {
          enabled: true,
          variant: this._getABTestVariant('gamificationLevel', ['low', 'medium', 'high']),
          percentage: 33
        }
      },

      // 系统配置
      system: {
        maxTestRounds: 5,
        precisionTimer: true,
        touchLatencyCompensation: true,
        performanceMonitoring: true
      },

      // 用户界面配置
      ui: {
        animations: true,
        soundEffects: false,
        hapticFeedback: true,
        darkMode: false
      }
    };

    this._loadFromStorage();
  }

  /**
   * 获取配置值
   * @param {string} path - 配置路径，如 'features.achievements'
   * @returns {*} 配置值
   */
  get(path) {
    return this._getNestedValue(this.config, path);
  }

  /**
   * 设置配置值
   * @param {string} path - 配置路径
   * @param {*} value - 配置值
   */
  set(path, value) {
    this._setNestedValue(this.config, path, value);
    this._saveToStorage();
  }

  /**
   * 检查功能是否启用
   * @param {string} feature - 功能名称
   * @returns {boolean} 是否启用
   */
  isFeatureEnabled(feature) {
    return this.get(`features.${feature}`) === true;
  }

  /**
   * 获取A/B测试变体
   * @param {string} experiment - 实验名称
   * @returns {string} 变体名称
   */
  getExperimentVariant(experiment) {
    const exp = this.get(`experiments.${experiment}`);
    return exp && exp.enabled ? exp.variant : null;
  }

  /**
   * 获取嵌套对象的值
   * @private
   */
  _getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current && current[key], obj);
  }

  /**
   * 设置嵌套对象的值
   * @private
   */
  _setNestedValue(obj, path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }

  /**
   * 获取A/B测试变体
   * @private
   */
  _getABTestVariant(experiment, variants) {
    // 基于用户ID或随机数确定变体
    const userId = localStorage.getItem('userId') || 'anonymous';
    const hash = this._simpleHash(userId + experiment);
    return variants[hash % variants.length];
  }

  /**
   * 简单哈希函数
   * @private
   */
  _simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash);
  }

  /**
   * 从localStorage加载配置
   * @private
   */
  _loadFromStorage() {
    try {
      const stored = localStorage.getItem('reactionTest_config');
      if (stored) {
        const storedConfig = JSON.parse(stored);
        // 合并存储的配置，保留默认值
        this.config = { ...this.config, ...storedConfig };
      }
    } catch (error) {
      console.warn('Failed to load config from storage:', error);
    }
  }

  /**
   * 保存配置到localStorage
   * @private
   */
  _saveToStorage() {
    try {
      localStorage.setItem('reactionTest_config', JSON.stringify(this.config));
    } catch (error) {
      console.warn('Failed to save config to storage:', error);
    }
  }
}

// 导出全局模块系统实例
window.ModuleSystem = ModuleSystem;
window.moduleSystem = new ModuleSystem();