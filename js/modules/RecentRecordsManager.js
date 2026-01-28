/**
 * Recent Records Manager - Manages recent test results and displays them in a table and chart
 */
class RecentRecordsManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    this.storageKey = 'reactionTest_recentRecords';
    this.maxRecords = 10;
    this.records = [];
  }

  async initialize() {
    await super.initialize();
    
    this.log('log', 'Initializing RecentRecordsManager');
    
    // Load existing records
    this.loadRecords();
    
    // Bind events
    this._bindEvents();
    
    // Update UI
    this.updateRecordsTable();
    this.updateProgressChart();
    
    this.log('log', 'RecentRecordsManager initialized successfully');
  }

  /**
   * Load records from localStorage
   */
  loadRecords() {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        this.records = JSON.parse(stored);
      } else {
        this.records = [];
      }
    } catch (error) {
      this.log('error', 'Failed to load records', error);
      this.records = [];
    }
  }

  /**
   * Save records to localStorage
   */
  saveRecords() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.records));
    } catch (error) {
      this.log('error', 'Failed to save records', error);
    }
  }

  /**
   * Add a new record
   * @param {number} score - The test score
   */
  addRecord(score) {
    const newRecord = {
      id: Date.now(),
      score: score,
      date: new Date().toLocaleString('ko-KR'),
      timestamp: Date.now()
    };

    // Add to the beginning of the array
    this.records.unshift(newRecord);

    // Keep only the most recent records
    if (this.records.length > this.maxRecords) {
      this.records = this.records.slice(0, this.maxRecords);
    }

    this.saveRecords();
    this.updateRecordsTable();
    this.updateProgressChart();
    
    this.emit('recentRecords:updated', { records: [...this.records] });
  }

  /**
   * Get all records
   * @returns {Array} Array of records
   */
  getRecords() {
    return [...this.records];
  }

  /**
   * Clear all records
   */
  clearRecords() {
    this.records = [];
    this.saveRecords();
    this.updateRecordsTable();
    this.updateProgressChart();
    
    this.emit('recentRecords:cleared');
  }

  /**
   * Update the records table UI
   */
  updateRecordsTable() {
    const tableBody = document.getElementById('recent-records-table-body');
    if (!tableBody) {
      this.log('warn', 'Recent records table body not found');
      return;
    }

    if (this.records.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="3" class="py-4 text-center text-slate-400">기록이 없습니다</td>
        </tr>
      `;
      return;
    }

    // Sort records by date (most recent first)
    const sortedRecords = [...this.records];

    tableBody.innerHTML = sortedRecords.map((record, index) => `
      <tr class="border-b border-slate-700">
        <td class="py-2 text-cyan-300">${index + 1}</td>
        <td class="py-2 font-medium text-white">${record.score}ms</td>
        <td class="py-2 text-slate-300">${new Date(record.timestamp).toLocaleTimeString('ko-KR')}</td>
      </tr>
    `).join('');
  }

  /**
   * Update the progress chart
   */
  updateProgressChart() {
    const canvas = document.getElementById('progress-chart');
    if (!canvas || this.records.length === 0) {
      return;
    }

    const ctx = canvas.getContext('2d');
    const chartWidth = canvas.width;
    const chartHeight = canvas.height;
    
    // Clear canvas
    ctx.clearRect(0, 0, chartWidth, chartHeight);

    // Prepare data for the chart (reverse to show oldest to newest)
    const scores = this.records.slice().reverse().map(record => record.score);
    
    if (scores.length < 2) {
      // If we have only one record, just draw a dot
      if (scores.length === 1) {
        ctx.beginPath();
        ctx.fillStyle = '#4f46e5';
        ctx.arc(chartWidth / 2, chartHeight / 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Find min and max for scaling
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);
    const range = maxScore - minScore || 1; // Prevent division by zero

    // Draw grid lines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
      const y = (i * (chartHeight / 5));
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(chartWidth, y);
      ctx.stroke();
    }

    // Draw line graph
    ctx.beginPath();
    ctx.strokeStyle = '#6366f1'; // Indigo color
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    scores.forEach((score, index) => {
      const x = (index * (chartWidth / (scores.length - 1)));
      // Calculate y position (inverted because y=0 is at the top)
      const y = chartHeight - ((score - minScore) / range) * chartHeight;

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();

    // Draw data points
    scores.forEach((score, index) => {
      const x = (index * (chartWidth / (scores.length - 1)));
      const y = chartHeight - ((score - minScore) / range) * chartHeight;

      // Draw circle
      ctx.beginPath();
      ctx.fillStyle = '#4f46e5'; // Indigo color
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /**
   * Bind event listeners
   * @private
   */
  _bindEvents() {
    // Listen for test completion events
    this.on('test:completed', (results) => {
      if (results && results.average) {
        this.addRecord(results.average);
      }
    });
    
    // Setup clear records button
    const clearBtn = document.getElementById('clear-records-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (confirm('정말로 모든 기록을 삭제하시겠습니까?')) {
          this.clearRecords();
        }
      });
    }
  }
}

// Register module
window.RecentRecordsManager = RecentRecordsManager;