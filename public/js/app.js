class NippohApp {
    constructor() {
        this.currentUser = null;
        this.currentEditingReport = null;
        this.init();
    }

    init() {
        this.bindEvents();
        this.checkAuthStatus();
        this.setTodayDate();
    }

    bindEvents() {
        // Login form
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });

        // Logout button
        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.logout();
        });

        // Tab switching
        document.getElementById('reportTab').addEventListener('click', () => {
            this.switchTab('report');
        });

        document.getElementById('listTab').addEventListener('click', () => {
            this.switchTab('list');
        });

        // Report form
        document.getElementById('reportForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveReport();
        });

        document.getElementById('clearForm').addEventListener('click', () => {
            this.clearReportForm();
        });

        // Filter controls
        document.getElementById('filterBtn').addEventListener('click', () => {
            this.loadReports();
        });

        document.getElementById('clearFilter').addEventListener('click', () => {
            this.clearFilter();
        });

        // Load report when date changes
        document.getElementById('reportDate').addEventListener('change', () => {
            this.loadReportForDate();
        });
    }

    async checkAuthStatus() {
        try {
            const response = await fetch('/api/auth/status');
            const data = await response.json();

            if (data.authenticated) {
                this.currentUser = data.user;
                this.showMainScreen();
            } else {
                this.showLoginScreen();
            }
        } catch (error) {
            console.error('Auth check error:', error);
            this.showLoginScreen();
        }
    }

    async login() {
        const form = document.getElementById('loginForm');
        const formData = new FormData(form);
        const loginError = document.getElementById('loginError');

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    username: formData.get('username'),
                    password: formData.get('password')
                })
            });

            const data = await response.json();

            if (data.success) {
                this.currentUser = data.user;
                this.showMainScreen();
                form.reset();
            } else {
                this.showError(loginError, data.error || 'ログインに失敗しました');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showError(loginError, 'ログインに失敗しました');
        }
    }

    async logout() {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
            this.currentUser = null;
            this.showLoginScreen();
        } catch (error) {
            console.error('Logout error:', error);
        }
    }

    showLoginScreen() {
        document.getElementById('loginScreen').classList.remove('hidden');
        document.getElementById('mainScreen').classList.add('hidden');
    }

    showMainScreen() {
        document.getElementById('loginScreen').classList.add('hidden');
        document.getElementById('mainScreen').classList.remove('hidden');
        document.getElementById('userDisplayName').textContent = this.currentUser.displayName;
        this.loadReports();
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.classList.remove('active');
        });

        // Hide all tab contents
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
        });

        // Show selected tab
        if (tabName === 'report') {
            document.getElementById('reportTab').classList.add('active');
            document.getElementById('reportContent').classList.remove('hidden');
        } else if (tabName === 'list') {
            document.getElementById('listTab').classList.add('active');
            document.getElementById('listContent').classList.remove('hidden');
            this.loadReports();
        }
    }

    setTodayDate() {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('reportDate').value = today;
    }

    async loadReportForDate() {
        const date = document.getElementById('reportDate').value;
        if (!date) return;

        try {
            const response = await fetch(`/api/reports/date/${date}`);
            
            if (response.ok) {
                const report = await response.json();
                this.populateReportForm(report);
                this.currentEditingReport = report;
            } else if (response.status === 404) {
                // No report for this date, clear form
                this.clearReportForm(false); // Don't reset date
                this.currentEditingReport = null;
            }
        } catch (error) {
            console.error('Error loading report:', error);
        }
    }

    populateReportForm(report) {
        document.getElementById('workContent').value = report.work_content;
        document.getElementById('hoursWorked').value = report.hours_worked;
        document.getElementById('comments').value = report.comments || '';
    }

    async saveReport() {
        const reportError = document.getElementById('reportError');
        const reportSuccess = document.getElementById('reportSuccess');
        
        this.hideMessage(reportError);
        this.hideMessage(reportSuccess);

        const formData = {
            reportDate: document.getElementById('reportDate').value,
            workContent: document.getElementById('workContent').value,
            hoursWorked: parseFloat(document.getElementById('hoursWorked').value) || 0,
            comments: document.getElementById('comments').value
        };

        try {
            let response;
            
            if (this.currentEditingReport) {
                // Update existing report
                response = await fetch(`/api/reports/${this.currentEditingReport.id}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        workContent: formData.workContent,
                        hoursWorked: formData.hoursWorked,
                        comments: formData.comments
                    })
                });
            } else {
                // Create new report
                response = await fetch('/api/reports', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(formData)
                });
            }

            const data = await response.json();

            if (response.ok) {
                this.showSuccess(reportSuccess, '日報を保存しました');
                this.currentEditingReport = data;
                // Refresh the reports list if it's visible
                if (!document.getElementById('listContent').classList.contains('hidden')) {
                    this.loadReports();
                }
            } else {
                this.showError(reportError, data.error || '保存に失敗しました');
            }
        } catch (error) {
            console.error('Save report error:', error);
            this.showError(reportError, '保存に失敗しました');
        }
    }

    clearReportForm(resetDate = true) {
        if (resetDate) {
            this.setTodayDate();
        }
        document.getElementById('workContent').value = '';
        document.getElementById('hoursWorked').value = '8';
        document.getElementById('comments').value = '';
        this.currentEditingReport = null;
        
        // Clear messages
        this.hideMessage(document.getElementById('reportError'));
        this.hideMessage(document.getElementById('reportSuccess'));
    }

    async loadReports() {
        const reportsList = document.getElementById('reportsList');
        reportsList.innerHTML = '<div class="loading">読み込み中...</div>';

        try {
            const startDate = document.getElementById('startDate').value;
            const endDate = document.getElementById('endDate').value;

            let url = '/api/reports?limit=50';
            if (startDate) url += `&startDate=${startDate}`;
            if (endDate) url += `&endDate=${endDate}`;

            const response = await fetch(url);
            const data = await response.json();

            if (response.ok) {
                this.renderReports(data.reports);
            } else {
                reportsList.innerHTML = '<div class="error-message show">日報の読み込みに失敗しました</div>';
            }
        } catch (error) {
            console.error('Load reports error:', error);
            reportsList.innerHTML = '<div class="error-message show">日報の読み込みに失敗しました</div>';
        }
    }

    renderReports(reports) {
        const reportsList = document.getElementById('reportsList');

        if (reports.length === 0) {
            reportsList.innerHTML = '<div class="loading">日報がありません</div>';
            return;
        }

        reportsList.innerHTML = reports.map(report => `
            <div class="report-item">
                <div class="report-header">
                    <div class="report-date">${this.formatDate(report.report_date)}</div>
                    <div class="report-hours">${report.hours_worked}時間</div>
                </div>
                <div class="report-content">
                    <h4>作業内容</h4>
                    <p>${this.escapeHtml(report.work_content)}</p>
                </div>
                ${report.comments ? `
                    <div class="report-comments">
                        <h4>コメント</h4>
                        <p>${this.escapeHtml(report.comments)}</p>
                    </div>
                ` : ''}
                <div class="report-actions">
                    <button class="btn btn-small btn-primary" onclick="app.editReport(${report.id})">編集</button>
                    <button class="btn btn-small btn-danger" onclick="app.deleteReport(${report.id})">削除</button>
                </div>
            </div>
        `).join('');
    }

    async editReport(reportId) {
        try {
            const response = await fetch(`/api/reports`);
            const data = await response.json();
            
            const report = data.reports.find(r => r.id === reportId);
            if (report) {
                // Switch to report tab and populate form
                this.switchTab('report');
                document.getElementById('reportDate').value = report.report_date;
                this.populateReportForm(report);
                this.currentEditingReport = report;
            }
        } catch (error) {
            console.error('Edit report error:', error);
        }
    }

    async deleteReport(reportId) {
        if (!confirm('この日報を削除しますか？')) {
            return;
        }

        try {
            const response = await fetch(`/api/reports/${reportId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.loadReports(); // Refresh the list
            } else {
                alert('削除に失敗しました');
            }
        } catch (error) {
            console.error('Delete report error:', error);
            alert('削除に失敗しました');
        }
    }

    clearFilter() {
        document.getElementById('startDate').value = '';
        document.getElementById('endDate').value = '';
        this.loadReports();
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('ja-JP', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            weekday: 'short'
        });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(element, message) {
        element.textContent = message;
        element.classList.add('show');
    }

    showSuccess(element, message) {
        element.textContent = message;
        element.classList.add('show');
    }

    hideMessage(element) {
        element.classList.remove('show');
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new NippohApp();
});