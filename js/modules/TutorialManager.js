/**
 * 튜토리얼 및 사용자 안내 매니저 - 사용자 경험 향상을 위한 안내 시스템
 */
class TutorialManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 튜토리얼 설정
    this.tutorialConfig = {
      steps: [
        {
          id: 'welcome',
          title: '반응속도 테스트에 오신 것을 환영합니다!',
          content: '이 테스트는 귀하의 반응 속도를 정확하게 측정합니다. 지시에 따라 주세요.',
          target: '#reaction-box',
          position: 'center'
        },
        {
          id: 'test_area',
          title: '테스트 영역',
          content: '이 영역에서 테스트가 진행됩니다. 초록색으로 변하면 클릭하세요!',
          target: '#reaction-box',
          position: 'bottom'
        },
        {
          id: 'stats_display',
          title: '실시간 통계',
          content: '현재 및 평균 기록이 실시간으로 표시됩니다.',
          target: '.grid.grid-cols-2.gap-2',
          position: 'bottom'
        },
        {
          id: 'gamification_panel',
          title: '게임화 요소',
          content: '귀하의 등급, 경험치, 업적을 확인할 수 있습니다.',
          target: '#gamification-panel',
          position: 'top'
        }
      ],
      cookieName: 'reactionTest_tutorialCompleted',
      showAgainAfterDays: 30
    };
    
    // 현재 튜토리얼 상태
    this.currentState = {
      isActive: false,
      currentStep: 0,
      completed: this._hasCompletedTutorial()
    };
  }

  async initialize() {
    await super.initialize();
    this.log('log', 'TutorialManager 초기화 중');
    
    // 이벤트 리스너 바인딩
    this._bindEvents();
    
    // 튜토리얼 자동 시작 조건 확인
    this._checkAutoStart();
    
    this.log('log', 'TutorialManager 초기화 성공');
  }

  /**
   * 튜토리얼 시작
   */
  startTutorial() {
    if (this.currentState.isActive) {
      this.log('warn', '튜토리얼이 이미 진행 중입니다');
      return false;
    }
    
    this.currentState.isActive = true;
    this.currentState.currentStep = 0;
    
    this._showStep(this.currentState.currentStep);
    
    // 튜토리얼 시작 이벤트 발생
    this.emit('tutorial:started', {
      timestamp: new Date().toISOString()
    });
    
    this.log('log', '튜토리얼 시작');
    
    return true;
  }

  /**
   * 다음 단계로 이동
   */
  nextStep() {
    if (!this.currentState.isActive) {
      return false;
    }
    
    this.currentState.currentStep++;
    
    if (this.currentState.currentStep >= this.tutorialConfig.steps.length) {
      // 튜토리얼 완료
      this._completeTutorial();
    } else {
      this._showStep(this.currentState.currentStep);
    }
    
    return true;
  }

  /**
   * 이전 단계로 이동
   */
  prevStep() {
    if (!this.currentState.isActive) {
      return false;
    }
    
    this.currentState.currentStep--;
    
    if (this.currentState.currentStep < 0) {
      this.currentState.currentStep = 0;
    }
    
    this._showStep(this.currentState.currentStep);
    
    return true;
  }

  /**
   * 튜토리얼 종료
   */
  endTutorial() {
    if (!this.currentState.isActive) {
      return false;
    }
    
    this._hideCurrentStep();
    this.currentState.isActive = false;
    
    // 튜토리얼 종료 이벤트 발생
    this.emit('tutorial:ended', {
      completed: this.currentState.currentStep >= this.tutorialConfig.steps.length - 1,
      stepsCompleted: this.currentState.currentStep + 1,
      timestamp: new Date().toISOString()
    });
    
    this.log('log', '튜토리얼 종료');
    
    return true;
  }

  /**
   * 단계 표시
   * @private
   */
  _showStep(stepIndex) {
    const step = this.tutorialConfig.steps[stepIndex];
    if (!step) {
      this.log('error', `유효하지 않은 튜토리얼 단계: ${stepIndex}`);
      return;
    }

    // 기존 오버레이 숨기기
    this._hideCurrentStep();

    // 대상 요소 찾기
    const targetElement = document.querySelector(step.target);
    if (!targetElement) {
      this.log('warn', `튜토리얼 대상 요소를 찾을 수 없음: ${step.target}`);
      // 다음 단계로 넘어감
      setTimeout(() => this.nextStep(), 1000);
      return;
    }

    // 오버레이 및 안내 패널 생성
    this._createOverlay(targetElement, step);
  }

  /**
   * 현재 단계 숨기기
   * @private
   */
  _hideCurrentStep() {
    const existingOverlay = document.querySelector('.tutorial-overlay');
    const existingPanel = document.querySelector('.tutorial-panel');
    
    if (existingOverlay) {
      existingOverlay.remove();
    }
    
    if (existingPanel) {
      existingPanel.remove();
    }
  }

  /**
   * 오버레이 및 패널 생성
   * @private
   */
  _createOverlay(targetElement, step) {
    // 요소 위치 계산
    const rect = targetElement.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    
    const elementTop = rect.top + scrollTop;
    const elementLeft = rect.left + scrollLeft;
    const elementWidth = rect.width;
    const elementHeight = rect.height;

    // 오버레이 생성 (대상 요소 외부를 어둡게)
    const overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.7);
      z-index: 9998;
      pointer-events: auto;
    `;

    // 대상 요소 주변 하이라이트 영역
    const highlight = document.createElement('div');
    highlight.style.cssText = `
      position: absolute;
      top: ${elementTop}px;
      left: ${elementLeft}px;
      width: ${elementWidth}px;
      height: ${elementHeight}px;
      border: 3px solid #3b82f6;
      border-radius: 8px;
      box-shadow: 0 0 20px rgba(59, 130, 246, 0.8);
      z-index: 9999;
      pointer-events: none;
    `;

    // 안내 패널 생성
    const panel = document.createElement('div');
    panel.className = 'tutorial-panel';
    panel.style.cssText = `
      position: absolute;
      background: white;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
      padding: 20px;
      z-index: 10000;
      max-width: 350px;
      min-width: 300px;
      font-family: sans-serif;
    `;

    // 위치 설정
    switch (step.position) {
      case 'top':
        panel.style.top = `${elementTop - 20 - panel.offsetHeight}px`;
        panel.style.left = `${elementLeft + (elementWidth / 2) - (panel.offsetWidth / 2)}px`;
        break;
      case 'bottom':
        panel.style.top = `${elementTop + elementHeight + 20}px`;
        panel.style.left = `${elementLeft + (elementWidth / 2) - (panel.offsetWidth / 2)}px`;
        break;
      case 'left':
        panel.style.top = `${elementTop + (elementHeight / 2) - (panel.offsetHeight / 2)}px`;
        panel.style.left = `${elementLeft - 20 - panel.offsetWidth}px`;
        break;
      case 'right':
        panel.style.top = `${elementTop + (elementHeight / 2) - (panel.offsetHeight / 2)}px`;
        panel.style.left = `${elementLeft + elementWidth + 20}px`;
        break;
      case 'center':
      default:
        panel.style.top = `${elementTop + (elementHeight / 2) - (panel.offsetHeight / 2)}px`;
        panel.style.left = `${elementLeft + (elementWidth / 2) - (panel.offsetWidth / 2)}px`;
        break;
    }

    // 패널 내용 구성
    panel.innerHTML = `
      <div style="margin-bottom: 12px;">
        <h3 style="margin: 0; color: #1e293b; font-size: 18px; font-weight: bold;">${step.title}</h3>
      </div>
      <div style="margin-bottom: 16px; color: #64748b; line-height: 1.5;">
        ${step.content}
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div style="color: #94a3b8; font-size: 14px;">
          ${this.currentState.currentStep + 1} / ${this.tutorialConfig.steps.length}
        </div>
        <div style="display: flex; gap: 8px;">
          <button id="tutorial-prev" style="
            padding: 6px 12px; 
            background: #e2e8f0; 
            border: none; 
            border-radius: 6px; 
            cursor: pointer; 
            font-weight: 500;
            color: #475569;
          ">이전</button>
          <button id="tutorial-next" style="
            padding: 6px 12px; 
            background: #3b82f6; 
            color: white; 
            border: none; 
            border-radius: 6px; 
            cursor: pointer; 
            font-weight: 500;
          ">${this.currentState.currentStep === this.tutorialConfig.steps.length - 1 ? '완료' : '다음'}</button>
          <button id="tutorial-close" style="
            padding: 6px 12px; 
            background: #94a3b8; 
            color: white; 
            border: none; 
            border-radius: 6px; 
            cursor: pointer; 
            font-weight: 500;
          ">닫기</button>
        </div>
      </div>
    `;

    // DOM에 추가
    document.body.appendChild(overlay);
    document.body.appendChild(highlight);
    document.body.appendChild(panel);

    // 이벤트 리스너 추가
    this._attachStepEvents();
  }

  /**
   * 단계 이벤트 연결
   * @private
   */
  _attachStepEvents() {
    const nextBtn = document.getElementById('tutorial-next');
    const prevBtn = document.getElementById('tutorial-prev');
    const closeBtn = document.getElementById('tutorial-close');

    if (nextBtn) {
      nextBtn.removeEventListener('click', this._handleNextClick);
      nextBtn.addEventListener('click', () => this.nextStep());
    }

    if (prevBtn) {
      prevBtn.removeEventListener('click', this._handlePrevClick);
      prevBtn.addEventListener('click', () => this.prevStep());
    }

    if (closeBtn) {
      closeBtn.removeEventListener('click', this._handleCloseClick);
      closeBtn.addEventListener('click', () => this.endTutorial());
    }
  }

  /**
   * 튜토리얼 완료 처리
   * @private
   */
  _completeTutorial() {
    this._hideCurrentStep();
    this.currentState.isActive = false;
    this.currentState.completed = true;
    
    // 완료 쿠키 설정
    this._setTutorialCompletedCookie();
    
    // 튜토리얼 완료 이벤트 발생
    this.emit('tutorial:completed', {
      timestamp: new Date().toISOString()
    });
    
    this.log('log', '튜토리얼 완료');
  }

  /**
   * 완료 쿠키 설정
   * @private
   */
  _setTutorialCompletedCookie() {
    const date = new Date();
    date.setTime(date.getTime() + (this.tutorialConfig.showAgainAfterDays * 24 * 60 * 60 * 1000));
    document.cookie = `${this.tutorialConfig.cookieName}=true; expires=${date.toUTCString()}; path=/`;
  }

  /**
   * 튜토리얼 완료 여부 확인
   * @private
   */
  _hasCompletedTutorial() {
    return document.cookie.split(';').some(cookie => 
      cookie.trim().startsWith(`${this.tutorialConfig.cookieName}=`)
    );
  }

  /**
   * 자동 시작 조건 확인
   * @private
   */
  _checkAutoStart() {
    // 설정에 따라 자동 시작 여부 결정 (예: 첫 방문 시)
    // 여기서는 수동 시작만 가능하도록 설정
  }

  /**
   * 이벤트 리스너 바인딩
   * @private
   */
  _bindEvents() {
    // 키보드 이벤트 (ESC로 튜토리얼 종료)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.currentState.isActive) {
        this.endTutorial();
      }
    });

    // 테스트 완료 시 사용자에게 팁 제공
    this.on('test:completed', (results) => {
      // 성과에 따른 피드백 제공
      this._provideTestFeedback(results);
    });
  }

  /**
   * 테스트 후 피드백 제공
   * @private
   */
  _provideTestFeedback(results) {
    let message = '';
    let type = 'info';

    if (results.average < 150) {
      message = `우수한 반응속도입니다! 상위 1% 실력이에요!`;
      type = 'success';
    } else if (results.average < 200) {
      message = `좋은 반응속도입니다! 상위 등급을 유지하고 있어요.`;
      type = 'success';
    } else if (results.average < 250) {
      message = ` decent한 반응속도입니다! 조금 더 연습하면 더 나아질 수 있어요.`;
      type = 'info';
    } else {
      message = `반응속도 향상을 위해 정기적인 훈련을 추천드려요.`;
      type = 'info';
    }

    // UI 매니저를 통해 알림 표시 (존재하는 경우)
    try {
      const uiManager = this.getModule('UIManager');
      uiManager.showNotification(message, type, 4000);
    } catch (e) {
      // UI 매니저가 없을 경우 콘솔에 표시
      console.log(`튜토리얼 피드백: ${message}`);
    }
  }

  /**
   * 튜토리얼 상태 가져오기
   */
  getState() {
    return { ...this.currentState };
  }
}

// 모듈 등록
window.TutorialManager = TutorialManager;