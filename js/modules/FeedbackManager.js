/**
 * 사용자 피드백 관리자 - 사용자 경험 개선을 위한 피드백 시스템
 */
class FeedbackManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 피드백 설정
    this.feedbackConfig = {
      types: {
        bug: { label: '버그 신고', icon: 'fa-bug', color: 'text-red-500' },
        suggestion: { label: '기능 제안', icon: 'fa-lightbulb', color: 'text-blue-500' },
        compliment: { label: '칭찬하기', icon: 'fa-star', color: 'text-yellow-500' },
        issue: { label: '문제 제기', icon: 'fa-exclamation-circle', color: 'text-orange-500' }
      },
      maxFeedbackLength: 1000,
      minFeedbackLength: 10,
      feedbackCooldown: 60000, // 1분
      storageKey: 'reactionTest_feedbacks'
    };
    
    // 현재 상태
    this.state = {
      lastFeedbackTime: null,
      isFeedbackFormOpen: false
    };
  }

  async initialize() {
    await super.initialize();
    this.log('log', 'FeedbackManager 초기화 중');
    
    // 이벤트 리스너 바인딩
    this._bindEvents();
    
    this.log('log', 'FeedbackManager 초기화 성공');
  }

  /**
   * 피드백 양식 표시
   */
  showFeedbackForm() {
    // 쿨다운 확인
    if (this._isInCooldown()) {
      this._showCooldownMessage();
      return false;
    }
    
    // 피드백 양식 표시
    this._createFeedbackModal();
    
    return true;
  }

  /**
   * 피드백 제출
   * @param {Object} feedbackData - 피드백 데이터
   */
  submitFeedback(feedbackData) {
    // 유효성 검사
    if (!this._validateFeedback(feedbackData)) {
      this.emit('feedback:validationError', {
        errors: this._getValidationErrors(feedbackData)
      });
      return false;
    }
    
    // 피드백 데이터 구조화
    const structuredFeedback = {
      id: this.generateId(),
      type: feedbackData.type,
      message: feedbackData.message,
      rating: feedbackData.rating || null,
      page: feedbackData.page || window.location.pathname,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString(),
      version: APP_CONFIG.version
    };
    
    // 로컬 저장
    this._saveFeedback(structuredFeedback);
    
    // 이벤트 발생
    this.emit('feedback:submitted', structuredFeedback);
    
    // 쿨다운 시작
    this.state.lastFeedbackTime = Date.now();
    
    // 사용자에게 알림
    this._showSuccessMessage();
    
    this.log('log', '피드백 제출 완료', structuredFeedback);
    
    return true;
  }

  /**
   * 피드백 목록 가져오기
   */
  getFeedbacks() {
    try {
      const feedbacks = localStorage.getItem(this.feedbackConfig.storageKey);
      return feedbacks ? JSON.parse(feedbacks) : [];
    } catch (error) {
      this.log('error', '피드백 로드 실패', error);
      return [];
    }
  }

  /**
   * 피드백 유효성 검사
   * @private
   */
  _validateFeedback(feedbackData) {
    const errors = this._getValidationErrors(feedbackData);
    return errors.length === 0;
  }

  /**
   * 유효성 검사 오류 가져오기
   * @private
   */
  _getValidationErrors(feedbackData) {
    const errors = [];
    
    if (!feedbackData.type || !this.feedbackConfig.types[feedbackData.type]) {
      errors.push('유효한 피드백 유형을 선택해주세요.');
    }
    
    if (!feedbackData.message || feedbackData.message.length < this.feedbackConfig.minFeedbackLength) {
      errors.push(`피드백 내용은 최소 ${this.feedbackConfig.minFeedbackLength}자 이상이어야 합니다.`);
    }
    
    if (feedbackData.message.length > this.feedbackConfig.maxFeedbackLength) {
      errors.push(`피드백 내용은 ${this.feedbackConfig.maxFeedbackLength}자를 넘을 수 없습니다.`);
    }
    
    return errors;
  }

  /**
   * 쿨다운 확인
   * @private
   */
  _isInCooldown() {
    if (!this.state.lastFeedbackTime) {
      return false;
    }
    
    return (Date.now() - this.state.lastFeedbackTime) < this.feedbackConfig.feedbackCooldown;
  }

  /**
   * 쿨다운 메시지 표시
   * @private
   */
  _showCooldownMessage() {
    try {
      const uiManager = this.getModule('UIManager');
      uiManager.showNotification(
        '피드백은 1분에 한 번만 제출할 수 있습니다.',
        'warning',
        3000
      );
    } catch (e) {
      alert('피드백은 1분에 한 번만 제출할 수 있습니다.');
    }
  }

  /**
   * 성공 메시지 표시
   * @private
   */
  _showSuccessMessage() {
    try {
      const uiManager = this.getModule('UIManager');
      uiManager.showNotification(
        '피드백이 성공적으로 제출되었습니다. 소중한 의견 감사합니다!',
        'success',
        4000
      );
    } catch (e) {
      alert('피드백이 성공적으로 제출되었습니다. 소중한 의견 감사합니다!');
    }
  }

  /**
   * 피드백 저장
   * @private
   */
  _saveFeedback(feedback) {
    try {
      const existingFeedbacks = this.getFeedbacks();
      existingFeedbacks.unshift(feedback); // 최신 순으로
      
      // 최대 100개까지만 유지
      if (existingFeedbacks.length > 100) {
        existingFeedbacks.splice(100);
      }
      
      localStorage.setItem(
        this.feedbackConfig.storageKey, 
        JSON.stringify(existingFeedbacks)
      );
    } catch (error) {
      this.log('error', '피드백 저장 실패', error);
    }
  }

  /**
   * 피드백 모달 생성
   * @private
   */
  _createFeedbackModal() {
    // 기존 모달 제거
    const existingModal = document.querySelector('#feedback-modal');
    if (existingModal) {
      existingModal.remove();
    }
    
    // 모달 배경
    const modalBackdrop = document.createElement('div');
    modalBackdrop.id = 'feedback-modal';
    modalBackdrop.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.7);
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    `;
    
    // 모달 컨텐츠
    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
      background: white;
      border-radius: 12px;
      padding: 30px;
      max-width: 500px;
      width: 100%;
      max-height: 90vh;
      overflow-y: auto;
      position: relative;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
    `;
    
    // 닫기 버튼
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '&times;';
    closeBtn.style.cssText = `
      position: absolute;
      top: 15px;
      right: 20px;
      background: none;
      border: none;
      font-size: 24px;
      cursor: pointer;
      color: #94a3b8;
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    
    // 제목
    const title = document.createElement('h2');
    title.textContent = '피드백 보내기';
    title.style.cssText = `
      margin: 0 0 20px 0;
      color: #1e293b;
      font-size: 24px;
      font-weight: bold;
    `;
    
    // 유형 선택
    const typeSelector = document.createElement('div');
    typeSelector.innerHTML = '<label style="display: block; margin-bottom: 10px; font-weight: bold; color: #334155;">피드백 유형</label>';
    
    Object.entries(this.feedbackConfig.types).forEach(([key, config]) => {
      const radioDiv = document.createElement('div');
      radioDiv.style.cssText = `
        display: flex;
        align-items: center;
        margin-bottom: 8px;
        padding: 10px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        cursor: pointer;
      `;
      
      radioDiv.innerHTML = `
        <input type="radio" name="feedback-type" id="fb-${key}" value="${key}" style="margin-right: 10px;">
        <label for="fb-${key}" style="display: flex; align-items: center; cursor: pointer; flex: 1;">
          <i class="fa-solid ${config.icon}" style="margin-right: 8px; color: ${config.color.replace('text-', '') === 'red-500' ? '#ef4444' : 
          config.color.replace('text-', '') === 'blue-500' ? '#3b82f6' : 
          config.color.replace('text-', '') === 'yellow-500' ? '#eab308' : '#f97316'};"></i>
          ${config.label}
        </label>
      `;
      
      radioDiv.addEventListener('click', () => {
        radioDiv.querySelector('input').checked = true;
      });
      
      typeSelector.appendChild(radioDiv);
    });
    
    // 메시지 입력
    const messageArea = document.createElement('div');
    messageArea.innerHTML = `
      <label style="display: block; margin: 20px 0 10px 0; font-weight: bold; color: #334155;">내용</label>
      <textarea id="feedback-message" placeholder="여러분의 소중한 의견을 입력해주세요..." 
        style="width: 100%; padding: 12px; border: 1px solid #cbd5e1; border-radius: 8px; resize: vertical; 
               min-height: 120px; font-family: inherit; font-size: 14px; margin-bottom: 10px;"></textarea>
      <div id="feedback-char-count" style="text-align: right; color: #94a3b8; font-size: 12px; height: 16px;">
        0/${this.feedbackConfig.maxFeedbackLength}
      </div>
    `;
    
    // 별점 (선택사항)
    const ratingSection = document.createElement('div');
    ratingSection.innerHTML = `
      <label style="display: block; margin: 20px 0 10px 0; font-weight: bold; color: #334155;">滿足度 (선택)</label>
      <div id="feedback-rating" style="display: flex; gap: 5px; margin-bottom: 20px;">
        ${[1,2,3,4,5].map(i => `
          <span class="star" data-value="${i}" style="font-size: 24px; cursor: pointer; color: #cbd5e1;">
            <i class="fa-regular fa-star"></i>
          </span>
        `).join('')}
      </div>
    `;
    
    // 제출 버튼
    const submitBtn = document.createElement('button');
    submitBtn.textContent = '피드백 제출';
    submitBtn.style.cssText = `
      width: 100%;
      padding: 14px;
      background: #3b82f6;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: bold;
      cursor: pointer;
      margin-top: 10px;
    `;
    
    // 이벤트 리스너 추가
    closeBtn.addEventListener('click', () => {
      modalBackdrop.remove();
      this.state.isFeedbackFormOpen = false;
    });
    
    // 문자 수 카운트
    const messageInput = messageArea.querySelector('#feedback-message');
    const charCount = messageArea.querySelector('#feedback-char-count');
    
    messageInput.addEventListener('input', () => {
      const length = messageInput.value.length;
      charCount.textContent = `${length}/${this.feedbackConfig.maxFeedbackLength}`;
      
      if (length > this.feedbackConfig.maxFeedbackLength) {
        charCount.style.color = '#ef4444';
      } else if (length > this.feedbackConfig.maxFeedbackLength * 0.9) {
        charCount.style.color = '#f59e0b';
      } else {
        charCount.style.color = '#94a3b8';
      }
    });
    
    // 별점 이벤트
    const stars = ratingSection.querySelectorAll('.star');
    let selectedRating = 0;
    
    stars.forEach(star => {
      star.addEventListener('click', () => {
        selectedRating = parseInt(star.dataset.value);
        
        stars.forEach((s, idx) => {
          const icon = s.querySelector('i');
          if (idx < selectedRating) {
            icon.className = 'fa-solid fa-star';
            icon.style.color = '#fbbf24';
          } else {
            icon.className = 'fa-regular fa-star';
            icon.style.color = '';
          }
        });
      });
    });
    
    // 제출 이벤트
    submitBtn.addEventListener('click', () => {
      const selectedType = typeSelector.querySelector('input[name="feedback-type"]:checked');
      const message = messageInput.value.trim();
      
      if (!selectedType) {
        alert('피드백 유형을 선택해주세요.');
        return;
      }
      
      if (!message || message.length < this.feedbackConfig.minFeedbackLength) {
        alert(`${this.feedbackConfig.minFeedbackLength}자 이상 입력해주세요.`);
        return;
      }
      
      if (message.length > this.feedbackConfig.maxFeedbackLength) {
        alert(`${this.feedbackConfig.maxFeedbackLength}자를 넘을 수 없습니다.`);
        return;
      }
      
      // 피드백 제출
      const feedbackData = {
        type: selectedType.value,
        message: message,
        rating: selectedRating,
        page: window.location.pathname
      };
      
      if (this.submitFeedback(feedbackData)) {
        modalBackdrop.remove();
        this.state.isFeedbackFormOpen = false;
      }
    });
    
    // 모달에 요소 추가
    modalContent.appendChild(closeBtn);
    modalContent.appendChild(title);
    modalContent.appendChild(typeSelector);
    modalContent.appendChild(messageArea);
    modalContent.appendChild(ratingSection);
    modalContent.appendChild(submitBtn);
    
    modalBackdrop.appendChild(modalContent);
    document.body.appendChild(modalBackdrop);
    
    this.state.isFeedbackFormOpen = true;
  }

  /**
   * 이벤트 리스너 바인딩
   * @private
   */
  _bindEvents() {
    // 키보드 이벤트 (ESC로 모달 닫기)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.state.isFeedbackFormOpen) {
        const modal = document.querySelector('#feedback-modal');
        if (modal) {
          modal.remove();
          this.state.isFeedbackFormOpen = false;
        }
      }
    });
  }

  /**
   * 피드백 상태 가져오기
   */
  getState() {
    return {
      ...this.state,
      cooldownRemaining: this._getCooldownRemaining(),
      feedbackCount: this.getFeedbacks().length
    };
  }

  /**
   * 쿨다운 남은 시간 가져오기
   * @private
   */
  _getCooldownRemaining() {
    if (!this.state.lastFeedbackTime) {
      return 0;
    }
    
    const remaining = this.feedbackConfig.feedbackCooldown - (Date.now() - this.state.lastFeedbackTime);
    return Math.max(0, remaining);
  }
}

// 모듈 등록
window.FeedbackManager = FeedbackManager;