/**
 * UI管理模块 - 处理用户界面相关功能
 */
class UIManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    this.animations = {
      enabled: true,
      duration: 300
    };
    
    this.notifications = [];
    this.modals = new Map();
  }

  async initialize() {
    await super.initialize();
    
    this.log('log', 'Initializing UIManager');
    
    // 初始化移动端菜单
    this._initializeMobileMenu();
    
    // 初始化通知系统
    this._initializeNotifications();
    
    // 初始化模态框系统
    this._initializeModals();
    
    // 监听测试引擎事件
    this._bindTestEngineEvents();
    
    // 加载用户界面配置
    this._loadUIConfig();
    
    this.log('log', 'UIManager initialized successfully');
  }

  /**
   * 显示通知
   * @param {string} message - 通知消息
   * @param {string} type - 通知类型 (success, error, warning, info)
   * @param {number} duration - 显示时长（毫秒）
   */
  showNotification(message, type = 'info', duration = 3000) {
    const notification = this._createNotification(message, type, duration);
    this.notifications.push(notification);
    
    // 添加到DOM
    const container = this._getNotificationContainer();
    container.appendChild(notification.element);
    
    // 显示动画
    requestAnimationFrame(() => {
      notification.element.classList.add('show');
    });
    
    // 自动隐藏
    if (duration > 0) {
      setTimeout(() => {
        this.hideNotification(notification.id);
      }, duration);
    }
    
    this.emit('ui:notificationShown', { id: notification.id, message, type });
    
    return notification.id;
  }

  /**
   * 隐藏通知
   * @param {string} notificationId - 通知ID
   */
  hideNotification(notificationId) {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (!notification) return;
    
    notification.element.classList.remove('show');
    
    setTimeout(() => {
      if (notification.element.parentNode) {
        notification.element.parentNode.removeChild(notification.element);
      }
      
      this.notifications = this.notifications.filter(n => n.id !== notificationId);
    }, this.animations.duration);
    
    this.emit('ui:notificationHidden', { id: notificationId });
  }

  /**
   * 显示成就解锁动画
   * @param {Object} achievement - 成就对象
   */
  showAchievementUnlock(achievement) {
    const achievementElement = this.createElement('div', {
      className: 'fixed top-4 right-4 z-50 bg-gradient-to-r from-yellow-400 to-orange-500 text-white p-6 rounded-xl shadow-2xl transform translate-x-full transition-transform duration-500 max-w-sm'
    });

    achievementElement.innerHTML = `
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
          <i class="fa-solid fa-trophy text-2xl"></i>
        </div>
        <div>
          <h3 class="font-bold text-lg">성취 달성!</h3>
          <p class="text-sm opacity-90">${achievement.name}</p>
          <p class="text-xs opacity-75">${achievement.description}</p>
        </div>
      </div>
    `;

    document.body.appendChild(achievementElement);

    // 显示动画
    requestAnimationFrame(() => {
      achievementElement.classList.remove('translate-x-full');
    });

    // 自动隐藏
    setTimeout(() => {
      achievementElement.classList.add('translate-x-full');
      setTimeout(() => {
        if (achievementElement.parentNode) {
          achievementElement.parentNode.removeChild(achievementElement);
        }
      }, 500);
    }, 4000);

    this.emit('ui:achievementShown', achievement);
  }

  /**
   * 显示等级提升动画
   * @param {Object} levelData - 等级数据
   */
  showLevelUp(levelData) {
    const levelUpElement = this.createElement('div', {
      className: 'fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm'
    });

    levelUpElement.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center transform scale-0 transition-transform duration-500 max-w-md mx-4">
        <div class="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <i class="fa-solid fa-arrow-up text-3xl text-white"></i>
        </div>
        <h2 class="text-3xl font-black text-slate-900 mb-2">레벨 업!</h2>
        <p class="text-lg text-slate-600 mb-4">레벨 ${levelData.newLevel}에 도달했습니다</p>
        <div class="bg-slate-100 rounded-full h-2 mb-4">
          <div class="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-1000" style="width: ${levelData.progress}%"></div>
        </div>
        <button class="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors" onclick="this.parentElement.parentElement.remove()">
          계속하기
        </button>
      </div>
    `;

    document.body.appendChild(levelUpElement);

    // 显示动画
    requestAnimationFrame(() => {
      const content = levelUpElement.querySelector('div > div');
      content.classList.remove('scale-0');
    });

    this.emit('ui:levelUpShown', levelData);
  }

  /**
   * 显示测试结果模态框
   * @param {Object} results - 测试结果
   */
  showTestResults(results) {
    const modal = this._createResultModal(results);
    this.showModal('testResults', modal);
  }

  /**
   * 显示模态框
   * @param {string} id - 模态框ID
   * @param {HTMLElement} content - 模态框内容
   */
  showModal(id, content) {
    // 创建模态框背景
    const modalBg = this.createElement('div', {
      className: 'fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4',
      id: `modal-${id}`
    });

    // 创建模态框容器
    const modalContainer = this.createElement('div', {
      className: 'bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto transform scale-95 opacity-0 transition-all duration-300'
    });

    modalContainer.appendChild(content);
    modalBg.appendChild(modalContainer);
    document.body.appendChild(modalBg);

    // 显示动画
    requestAnimationFrame(() => {
      modalContainer.classList.remove('scale-95', 'opacity-0');
    });

    // 点击背景关闭
    modalBg.addEventListener('click', (e) => {
      if (e.target === modalBg) {
        this.hideModal(id);
      }
    });

    // ESC键关闭
    const escHandler = (e) => {
      if (e.key === 'Escape') {
        this.hideModal(id);
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);

    this.modals.set(id, { element: modalBg, escHandler });
    this.emit('ui:modalShown', { id });
  }

  /**
   * 隐藏模态框
   * @param {string} id - 模态框ID
   */
  hideModal(id) {
    const modal = this.modals.get(id);
    if (!modal) return;

    const modalContainer = modal.element.querySelector('div');
    modalContainer.classList.add('scale-95', 'opacity-0');

    setTimeout(() => {
      if (modal.element.parentNode) {
        modal.element.parentNode.removeChild(modal.element);
      }
      document.removeEventListener('keydown', modal.escHandler);
      this.modals.delete(id);
    }, 300);

    this.emit('ui:modalHidden', { id });
  }

  /**
   * 更新进度条
   * @param {string} selector - 进度条选择器
   * @param {number} progress - 进度百分比 (0-100)
   * @param {boolean} animated - 是否使用动画
   */
  updateProgress(selector, progress, animated = true) {
    const progressBar = this.$(selector);
    if (!progressBar) return;

    const clampedProgress = Math.max(0, Math.min(100, progress));
    
    if (animated) {
      progressBar.style.transition = 'width 0.5s ease-out';
    }
    
    progressBar.style.width = `${clampedProgress}%`;
    
    this.emit('ui:progressUpdated', { selector, progress: clampedProgress });
  }

  /**
   * 切换暗色模式
   * @param {boolean} enabled - 是否启用暗色模式
   */
  toggleDarkMode(enabled) {
    if (enabled) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    
    this.setConfig('ui.darkMode', enabled);
    this.emit('ui:darkModeToggled', { enabled });
  }

  /**
   * 设置动画启用状态
   * @param {boolean} enabled - 是否启用动画
   */
  setAnimationsEnabled(enabled) {
    this.animations.enabled = enabled;
    
    if (!enabled) {
      document.documentElement.style.setProperty('--animation-duration', '0s');
    } else {
      document.documentElement.style.removeProperty('--animation-duration');
    }
    
    this.setConfig('ui.animations', enabled);
    this.emit('ui:animationsToggled', { enabled });
  }

  /**
   * 初始化移动端菜单
   * @private
   */
  _initializeMobileMenu() {
    const btnMenu = this.$('#mobile-menu-button');
    const menu = this.$('#mobile-menu');
    
    if (!btnMenu || !menu) return;

    btnMenu.addEventListener('click', () => {
      const isExpanded = btnMenu.getAttribute('aria-expanded') === 'true';
      btnMenu.setAttribute('aria-expanded', !isExpanded);
      menu.classList.toggle('open');
      
      this.emit('ui:mobileMenuToggled', { expanded: !isExpanded });
    });
  }

  /**
   * 初始化通知系统
   * @private
   */
  _initializeNotifications() {
    // 创建通知容器
    if (!this.$('#notification-container')) {
      const container = this.createElement('div', {
        id: 'notification-container',
        className: 'fixed top-4 right-4 z-50 space-y-2'
      });
      document.body.appendChild(container);
    }
  }

  /**
   * 初始化模态框系统
   * @private
   */
  _initializeModals() {
    // 模态框系统已在showModal方法中动态创建
    this.log('log', 'Modal system initialized');
  }

  /**
   * 绑定测试引擎事件
   * @private
   */
  _bindTestEngineEvents() {
    this.on('test:completed', (results) => {
      this.showTestResults(results);
    });

    this.on('test:newHighScore', (data) => {
      this.showNotification(
        `새로운 최고 기록! ${data.score}ms`,
        'success',
        5000
      );
    });

    this.on('test:earlyClick', () => {
      // 可以添加震动反馈或其他UI反馈
      if (navigator.vibrate) {
        navigator.vibrate(200);
      }
    });
    
    // 업적 해금 이벤트 리스너
    this.on('achievement:unlocked', (data) => {
      this.showAchievementUnlock(data.achievement);
    });
    
    // 레벨 업 이벤트 리스너
    this.on('level:upgraded', (data) => {
      this.showLevelUp(data);
    });
    
    // 능력 평가 완료 이벤트 리스너
    this.on('training:assessmentCompleted', (assessment) => {
      this.showNotification(
        `능력 평가 완료! 추천 훈련 계획: ${this._getPlanDisplayName(assessment.recommendedPlan)}`,
        'info',
        5000
      );
    });
    
    // 훈련 세션 시작 이벤트 리스너
    this.on('training:sessionStarted', (sessionData) => {
      this.showNotification(
        `훈련 세션 ${sessionData.session} 시작!`,
        'success',
        3000
      );
    });
    
    // 훈련 운동 완료 이벤트 리스너
    this.on('training:exerciseCompleted', (exerciseData) => {
      if (exerciseData.result.responseTime < 200) {
        this.showNotification(
          `우수한 반응! ${exerciseData.result.responseTime}ms`,
          'success',
          2000
        );
      }
    });
    
    // 훈련 세션 완료 이벤트 리스너
    this.on('training:sessionCompleted', (summary) => {
      this.showNotification(
        `세션 완료! 평균 ${summary.averageResponseTime}ms`,
        'info',
        3000
      );
    });
  }

  /**
   * 加载UI配置
   * @private
   */
  _loadUIConfig() {
    const uiConfig = this.getConfig('ui');
    if (uiConfig) {
      this.setAnimationsEnabled(uiConfig.animations !== false);
      this.toggleDarkMode(uiConfig.darkMode === true);
    }
  }

  /**
   * 创建通知元素
   * @private
   */
  _createNotification(message, type, duration) {
    const id = this.generateId();
    
    const typeStyles = {
      success: 'bg-green-500 text-white',
      error: 'bg-red-500 text-white',
      warning: 'bg-yellow-500 text-black',
      info: 'bg-blue-500 text-white'
    };

    const typeIcons = {
      success: 'fa-check-circle',
      error: 'fa-exclamation-circle',
      warning: 'fa-exclamation-triangle',
      info: 'fa-info-circle'
    };

    const element = this.createElement('div', {
      className: `${typeStyles[type]} p-4 rounded-lg shadow-lg transform translate-x-full transition-transform duration-300 flex items-center gap-3 max-w-sm`,
      dataset: { notificationId: id }
    });

    element.innerHTML = `
      <i class="fa-solid ${typeIcons[type]}"></i>
      <span class="flex-1">${message}</span>
      <button class="ml-2 opacity-70 hover:opacity-100" onclick="window.moduleSystem.getModule('UIManager').hideNotification('${id}')">
        <i class="fa-solid fa-times"></i>
      </button>
    `;

    return { id, element, type, message, duration };
  }

  /**
   * 获取通知容器
   * @private
   */
  _getNotificationContainer() {
    return this.$('#notification-container');
  }

  /**
   * 创建测试结果模态框
   * @private
   */
  _createResultModal(results) {
    const modal = this.createElement('div', {
      className: 'p-8'
    });

    modal.innerHTML = `
      <div class="text-center mb-6">
        <h2 class="text-3xl font-black text-slate-900 mb-2">테스트 완료!</h2>
        <p class="text-slate-600">당신의 반응속도 결과입니다</p>
      </div>
      
      <div class="grid grid-cols-2 gap-4 mb-6">
        <div class="bg-slate-50 p-4 rounded-xl text-center">
          <div class="text-2xl font-black text-blue-600">${results.average}ms</div>
          <div class="text-sm text-slate-500">평균 반응속도</div>
        </div>
        <div class="bg-slate-50 p-4 rounded-xl text-center">
          <div class="text-2xl font-black text-green-600">${results.best}ms</div>
          <div class="text-sm text-slate-500">최고 기록</div>
        </div>
        <div class="bg-slate-50 p-4 rounded-xl text-center">
          <div class="text-2xl font-black text-purple-600">${Math.round(results.consistency)}%</div>
          <div class="text-sm text-slate-500">일관성</div>
        </div>
        <div class="bg-slate-50 p-4 rounded-xl text-center">
          <div class="text-2xl font-black text-orange-600">${results.tier}</div>
          <div class="text-sm text-slate-500">티어</div>
        </div>
      </div>
      
      <div class="mb-6">
        <h3 class="font-bold text-slate-900 mb-2">라운드별 기록</h3>
        <div class="flex gap-2">
          ${results.scores.map((score, index) => `
            <div class="flex-1 bg-slate-100 p-2 rounded text-center text-sm">
              <div class="font-bold">${index + 1}</div>
              <div class="text-slate-600">${score}ms</div>
            </div>
          `).join('')}
        </div>
      </div>
      
      <div class="flex gap-4">
        <button class="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors" onclick="window.moduleSystem.getModule('UIManager').hideModal('testResults'); window.moduleSystem.getModule('TestEngine').resetTest();">
          다시 시작
        </button>
        <button class="flex-1 bg-slate-600 text-white py-3 rounded-lg font-bold hover:bg-slate-700 transition-colors" onclick="window.moduleSystem.getModule('UIManager').hideModal('testResults');">
          닫기
        </button>
      </div>
    `;

    return modal;
  }
  
  /**
   * 훈련 계획 표시 이름 가져오기
   * @private
   */
  _getPlanDisplayName(planType) {
    const names = {
      'beginner': '입문자 훈련',
      'intermediate': '중급자 훈련',
      'advanced': '고급자 훈련'
    };
    
    return names[planType] || planType;
  }
}

// 注册模块
window.UIManager = UIManager;