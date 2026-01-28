/**
 * 基础模块类 - 所有功能模块的基类
 */
class BaseModule {
  constructor(moduleSystem) {
    this.moduleSystem = moduleSystem;
    this.eventBus = moduleSystem.getEventBus();
    this.config = moduleSystem.getConfig();
    this.isInitialized = false;
    this.name = this.constructor.name;
  }

  /**
   * 模块初始化方法 - 子类应该重写此方法
   */
  async initialize() {
    console.log(`Initializing module: ${this.name}`);
    this.isInitialized = true;
  }

  /**
   * 模块销毁方法 - 子类应该重写此方法进行清理
   */
  async destroy() {
    console.log(`Destroying module: ${this.name}`);
    this.isInitialized = false;
  }

  /**
   * 获取其他模块实例
   * @param {string} moduleName - 模块名称
   * @returns {Object} 模块实例
   */
  getModule(moduleName) {
    return this.moduleSystem.getModule(moduleName);
  }

  /**
   * 发送事件
   * @param {string} event - 事件名称
   * @param {*} data - 事件数据
   */
  emit(event, data) {
    this.eventBus.emit(event, data);
  }

  /**
   * 监听事件
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  on(event, callback) {
    this.eventBus.on(event, callback);
  }

  /**
   * 移除事件监听
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   */
  off(event, callback) {
    this.eventBus.off(event, callback);
  }

  /**
   * 检查功能是否启用
   * @param {string} feature - 功能名称
   * @returns {boolean} 是否启用
   */
  isFeatureEnabled(feature) {
    return this.config.isFeatureEnabled(feature);
  }

  /**
   * 获取配置值
   * @param {string} path - 配置路径
   * @returns {*} 配置值
   */
  getConfig(path) {
    return this.config.get(path);
  }

  /**
   * 设置配置值
   * @param {string} path - 配置路径
   * @param {*} value - 配置值
   */
  setConfig(path, value) {
    this.config.set(path, value);
  }

  /**
   * 记录日志
   * @param {string} level - 日志级别 (log, warn, error)
   * @param {string} message - 日志消息
   * @param {*} data - 附加数据
   */
  log(level, message, data = null) {
    const logMessage = `[${this.name}] ${message}`;
    
    switch (level) {
      case 'warn':
        console.warn(logMessage, data);
        break;
      case 'error':
        console.error(logMessage, data);
        break;
      default:
        console.log(logMessage, data);
    }
  }

  /**
   * 创建DOM元素的辅助方法
   * @param {string} tag - 标签名
   * @param {Object} attributes - 属性对象
   * @param {string} content - 内容
   * @returns {HTMLElement} 创建的元素
   */
  createElement(tag, attributes = {}, content = '') {
    const element = document.createElement(tag);
    
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'dataset') {
        Object.entries(value).forEach(([dataKey, dataValue]) => {
          element.dataset[dataKey] = dataValue;
        });
      } else {
        element.setAttribute(key, value);
      }
    });

    if (content) {
      element.innerHTML = content;
    }

    return element;
  }

  /**
   * 查找DOM元素的辅助方法
   * @param {string} selector - CSS选择器
   * @param {HTMLElement} parent - 父元素，默认为document
   * @returns {HTMLElement} 找到的元素
   */
  $(selector, parent = document) {
    return parent.querySelector(selector);
  }

  /**
   * 查找多个DOM元素的辅助方法
   * @param {string} selector - CSS选择器
   * @param {HTMLElement} parent - 父元素，默认为document
   * @returns {NodeList} 找到的元素列表
   */
  $$(selector, parent = document) {
    return parent.querySelectorAll(selector);
  }

  /**
   * 添加事件监听器的辅助方法
   * @param {HTMLElement} element - 目标元素
   * @param {string} event - 事件名称
   * @param {Function} handler - 事件处理函数
   * @param {Object} options - 事件选项
   */
  addEventListeners(element, events) {
    Object.entries(events).forEach(([event, handler]) => {
      element.addEventListener(event, handler.bind(this));
    });
  }

  /**
   * 防抖函数
   * @param {Function} func - 要防抖的函数
   * @param {number} wait - 等待时间（毫秒）
   * @returns {Function} 防抖后的函数
   */
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * 节流函数
   * @param {Function} func - 要节流的函数
   * @param {number} limit - 限制时间（毫秒）
   * @returns {Function} 节流后的函数
   */
  throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }

  /**
   * 异步延迟函数
   * @param {number} ms - 延迟时间（毫秒）
   * @returns {Promise} Promise对象
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 生成唯一ID
   * @returns {string} 唯一ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

// 导出基础模块类
window.BaseModule = BaseModule;