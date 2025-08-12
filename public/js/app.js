class NippohApp {
    constructor() {
        this.currentUser = null;
        this.currentEditingReport = null;
        this.currentEditingUser = null;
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

        document.getElementById('statsTab').addEventListener('click', () => {
            this.switchTab('stats');
        });

        document.getElementById('usersTab').addEventListener('click', () => {
            this.switchTab('users');
        });

        document.getElementById('settingsTab').addEventListener('click', () => {
            this.switchTab('settings');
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

        // Admin view controls
        document.getElementById('viewAllReports').addEventListener('change', (e) => {
            this.toggleAllReportsView(e.target.checked);
        });

        document.getElementById('userFilter').addEventListener('change', () => {
            this.loadReports();
        });

        // Load report when date changes
        document.getElementById('reportDate').addEventListener('change', () => {
            this.loadReportForDate();
        });

        // User management events
        document.getElementById('userForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createUser();
        });

        document.getElementById('cancelUserForm').addEventListener('click', () => {
            this.clearUserForm();
        });

        // User edit modal events
        document.getElementById('editUserForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateUser();
        });

        document.getElementById('closeUserModal').addEventListener('click', () => {
            this.closeUserModal();
        });

        document.getElementById('cancelEditUser').addEventListener('click', () => {
            this.closeUserModal();
        });

        // Close modal when clicking outside
        document.getElementById('userEditModal').addEventListener('click', (e) => {
            if (e.target.id === 'userEditModal') {
                this.closeUserModal();
            }
        });

        // Statistics events
        document.getElementById('loadStatsBtn').addEventListener('click', () => {
            this.loadStats();
        });

        document.getElementById('clearStatsFilter').addEventListener('click', () => {
            this.clearStatsFilter();
        });

        // Settings events
        document.getElementById('changePasswordForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.changePassword();
        });

        document.getElementById('cancelPasswordChange').addEventListener('click', () => {
            this.clearPasswordForm();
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
        
        // Show admin-only elements if user is admin
        this.toggleAdminElements(this.currentUser.isAdmin);
        
        // Load user list for filter if admin
        if (this.currentUser.isAdmin) {
            this.loadUsersForFilter();
        }
        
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
        } else if (tabName === 'stats') {
            document.getElementById('statsTab').classList.add('active');
            document.getElementById('statsContent').classList.remove('hidden');
            this.loadStats();
        } else if (tabName === 'users') {
            document.getElementById('usersTab').classList.add('active');
            document.getElementById('usersContent').classList.remove('hidden');
            this.loadUsers();
        } else if (tabName === 'settings') {
            document.getElementById('settingsTab').classList.add('active');
            document.getElementById('settingsContent').classList.remove('hidden');
            this.clearPasswordForm();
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
            
            // Admin-specific parameters
            const viewAllReports = document.getElementById('viewAllReports').checked;
            const selectedUserId = document.getElementById('userFilter').value;
            
            if (this.currentUser.isAdmin && viewAllReports) {
                url += '&viewAll=true';
                if (selectedUserId) {
                    url += `&userId=${selectedUserId}`;
                }
            }

            const response = await fetch(url);
            const data = await response.json();

            if (response.ok) {
                this.renderReports(data.reports, data.isAdmin && viewAllReports);
            } else {
                reportsList.innerHTML = '<div class="error-message show">日報の読み込みに失敗しました</div>';
            }
        } catch (error) {
            console.error('Load reports error:', error);
            reportsList.innerHTML = '<div class="error-message show">日報の読み込みに失敗しました</div>';
        }
    }

    renderReports(reports, showAllUsers = false) {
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
                    ${showAllUsers ? `<div class="report-user">👤 ${this.escapeHtml(report.display_name)}</div>` : ''}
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
                    ${!showAllUsers || report.user_id === this.currentUser.id ? `
                        <button class="btn btn-small btn-primary" onclick="app.editReport(${report.id})">編集</button>
                        <button class="btn btn-small btn-danger" onclick="app.deleteReport(${report.id})">削除</button>
                    ` : ''}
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

    // Admin UI toggle
    toggleAdminElements(isAdmin) {
        const adminElements = document.querySelectorAll('.admin-only');
        adminElements.forEach(element => {
            if (isAdmin) {
                element.classList.remove('hidden');
                element.classList.add('show-admin');
            } else {
                element.classList.add('hidden');
                element.classList.remove('show-admin');
            }
        });
    }

    // User Management Methods
    async loadUsers() {
        const usersList = document.getElementById('usersList');
        usersList.innerHTML = '<div class="loading">読み込み中...</div>';

        try {
            const response = await fetch('/api/users');
            const data = await response.json();

            if (response.ok) {
                this.renderUsers(data.users);
            } else {
                usersList.innerHTML = '<div class="error-message show">ユーザー一覧の読み込みに失敗しました</div>';
            }
        } catch (error) {
            console.error('Load users error:', error);
            usersList.innerHTML = '<div class="error-message show">ユーザー一覧の読み込みに失敗しました</div>';
        }
    }

    renderUsers(users) {
        const usersList = document.getElementById('usersList');

        if (users.length === 0) {
            usersList.innerHTML = '<div class="loading">ユーザーがいません</div>';
            return;
        }

        usersList.innerHTML = users.map(user => `
            <div class="user-item">
                <div class="user-info">
                    <h4>
                        ${this.escapeHtml(user.display_name)}
                        ${user.is_admin ? '<span class="user-badge admin">管理者</span>' : '<span class="user-badge">一般</span>'}
                    </h4>
                    <p><strong>ユーザー名:</strong> ${this.escapeHtml(user.username)}</p>
                    <p><strong>登録日:</strong> ${this.formatDate(user.created_at)}</p>
                </div>
                <div class="user-actions">
                    <button class="btn btn-small btn-primary" onclick="app.editUser(${user.id})">編集</button>
                    ${user.id !== this.currentUser.id ? 
                        `<button class="btn btn-small btn-danger" onclick="app.deleteUser(${user.id}, '${this.escapeHtml(user.username)}')">削除</button>` 
                        : ''}
                </div>
            </div>
        `).join('');
    }

    async createUser() {
        const userFormError = document.getElementById('userFormError');
        const userFormSuccess = document.getElementById('userFormSuccess');
        
        this.hideMessage(userFormError);
        this.hideMessage(userFormSuccess);

        const formData = {
            username: document.getElementById('newUsername').value,
            displayName: document.getElementById('newDisplayName').value,
            password: document.getElementById('newPassword').value,
            isAdmin: document.getElementById('newIsAdmin').checked
        };

        try {
            const response = await fetch('/api/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (response.ok) {
                this.showSuccess(userFormSuccess, 'ユーザーを作成しました');
                this.clearUserForm();
                this.loadUsers();
            } else {
                this.showError(userFormError, data.error || '作成に失敗しました');
            }
        } catch (error) {
            console.error('Create user error:', error);
            this.showError(userFormError, '作成に失敗しました');
        }
    }

    async editUser(userId) {
        try {
            const response = await fetch(`/api/users/${userId}`);
            const user = await response.json();

            if (response.ok) {
                this.currentEditingUser = user;
                document.getElementById('editUserId').value = user.id;
                document.getElementById('editDisplayName').value = user.display_name;
                document.getElementById('editPassword').value = '';
                document.getElementById('editIsAdmin').checked = user.is_admin;

                this.hideMessage(document.getElementById('editUserError'));
                this.hideMessage(document.getElementById('editUserSuccess'));

                document.getElementById('userEditModal').classList.remove('hidden');
            }
        } catch (error) {
            console.error('Edit user error:', error);
            alert('ユーザー情報の取得に失敗しました');
        }
    }

    async updateUser() {
        const editUserError = document.getElementById('editUserError');
        const editUserSuccess = document.getElementById('editUserSuccess');
        
        this.hideMessage(editUserError);
        this.hideMessage(editUserSuccess);

        const userId = document.getElementById('editUserId').value;
        const formData = {
            displayName: document.getElementById('editDisplayName').value,
            isAdmin: document.getElementById('editIsAdmin').checked
        };

        const password = document.getElementById('editPassword').value;
        if (password) {
            formData.password = password;
        }

        try {
            const response = await fetch(`/api/users/${userId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (response.ok) {
                this.showSuccess(editUserSuccess, 'ユーザーを更新しました');
                setTimeout(() => {
                    this.closeUserModal();
                    this.loadUsers();
                }, 1500);
            } else {
                this.showError(editUserError, data.error || '更新に失敗しました');
            }
        } catch (error) {
            console.error('Update user error:', error);
            this.showError(editUserError, '更新に失敗しました');
        }
    }

    async deleteUser(userId, username) {
        if (!confirm(`ユーザー「${username}」を削除しますか？\nこの操作は元に戻せません。`)) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${userId}`, {
                method: 'DELETE'
            });

            const data = await response.json();

            if (response.ok) {
                alert('ユーザーを削除しました');
                this.loadUsers();
            } else {
                alert(data.error || '削除に失敗しました');
            }
        } catch (error) {
            console.error('Delete user error:', error);
            alert('削除に失敗しました');
        }
    }

    clearUserForm() {
        document.getElementById('newUsername').value = '';
        document.getElementById('newDisplayName').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('newIsAdmin').checked = false;
        
        this.hideMessage(document.getElementById('userFormError'));
        this.hideMessage(document.getElementById('userFormSuccess'));
    }

    closeUserModal() {
        document.getElementById('userEditModal').classList.add('hidden');
        this.currentEditingUser = null;
    }

    // Admin Reports Management Methods
    async loadUsersForFilter() {
        try {
            const response = await fetch('/api/users');
            const data = await response.json();

            if (response.ok) {
                const userFilter = document.getElementById('userFilter');
                // Clear existing options except the first one (全員)
                userFilter.innerHTML = '<option value="">全員</option>';
                
                data.users.forEach(user => {
                    const option = document.createElement('option');
                    option.value = user.id;
                    option.textContent = user.display_name;
                    userFilter.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Load users for filter error:', error);
        }
    }

    toggleAllReportsView(showAll) {
        const userFilterGroup = document.getElementById('userFilterGroup');
        
        if (showAll && this.currentUser.isAdmin) {
            userFilterGroup.classList.add('show-admin');
        } else {
            userFilterGroup.classList.remove('show-admin');
            document.getElementById('userFilter').value = ''; // Reset filter
        }
        
        this.loadReports();
    }

    clearFilter() {
        document.getElementById('startDate').value = '';
        document.getElementById('endDate').value = '';
        document.getElementById('userFilter').value = '';
        document.getElementById('viewAllReports').checked = false;
        this.toggleAllReportsView(false);
        this.loadReports();
    }

    // Statistics Methods
    async loadStats() {
        const userStatsTable = document.getElementById('userStatsTable');
        userStatsTable.innerHTML = '<div class="loading-stats">統計を読み込み中...</div>';

        try {
            const startDate = document.getElementById('statsStartDate').value;
            const endDate = document.getElementById('statsEndDate').value;
            
            let url = '/api/reports/stats';
            const params = [];
            if (startDate) params.push(`startDate=${startDate}`);
            if (endDate) params.push(`endDate=${endDate}`);
            if (params.length > 0) url += `?${params.join('&')}`;

            const response = await fetch(url);
            const data = await response.json();

            if (response.ok) {
                this.renderStats(data);
            } else {
                userStatsTable.innerHTML = '<div class="loading-stats">統計の読み込みに失敗しました</div>';
            }
        } catch (error) {
            console.error('Load stats error:', error);
            userStatsTable.innerHTML = '<div class="loading-stats">統計の読み込みに失敗しました</div>';
        }
    }

    renderStats(data) {
        // Update overall statistics
        document.getElementById('totalUsers').textContent = data.overall.total_users;
        document.getElementById('totalReports').textContent = data.overall.total_reports;
        document.getElementById('totalHours').textContent = `${data.overall.total_hours.toFixed(1)}h`;
        document.getElementById('averageHours').textContent = `${data.overall.average_hours_per_report.toFixed(1)}h`;

        // Render user statistics table
        const userStatsTable = document.getElementById('userStatsTable');
        
        if (data.users.length === 0) {
            userStatsTable.innerHTML = '<div class="loading-stats">データがありません</div>';
            return;
        }

        const tableHtml = `
            <table>
                <thead>
                    <tr>
                        <th>ユーザー名</th>
                        <th>表示名</th>
                        <th class="numeric-cell">日報数</th>
                        <th class="numeric-cell">総稼働時間</th>
                        <th class="numeric-cell">平均時間/日</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.users.map(user => `
                        <tr>
                            <td>${this.escapeHtml(user.username)}</td>
                            <td class="user-name">${this.escapeHtml(user.display_name)}</td>
                            <td class="numeric-cell">${user.report_count}</td>
                            <td class="numeric-cell hours-cell">${user.total_hours.toFixed(1)}h</td>
                            <td class="numeric-cell">${user.average_hours.toFixed(1)}h</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        userStatsTable.innerHTML = tableHtml;
    }

    clearStatsFilter() {
        document.getElementById('statsStartDate').value = '';
        document.getElementById('statsEndDate').value = '';
        this.loadStats();
    }

    // Settings Methods
    async changePassword() {
        const changePasswordError = document.getElementById('changePasswordError');
        const changePasswordSuccess = document.getElementById('changePasswordSuccess');
        
        this.hideMessage(changePasswordError);
        this.hideMessage(changePasswordSuccess);

        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        // Client-side validation
        if (!currentPassword || !newPassword || !confirmPassword) {
            this.showError(changePasswordError, 'すべてのフィールドを入力してください');
            return;
        }

        if (newPassword !== confirmPassword) {
            this.showError(changePasswordError, '新しいパスワードが一致しません');
            return;
        }

        if (newPassword.length < 4) {
            this.showError(changePasswordError, 'パスワードは4文字以上である必要があります');
            return;
        }

        if (currentPassword === newPassword) {
            this.showError(changePasswordError, '新しいパスワードは現在のパスワードと異なる必要があります');
            return;
        }

        try {
            const response = await fetch('/api/auth/change-password', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    currentPassword: currentPassword,
                    newPassword: newPassword
                })
            });

            const data = await response.json();

            if (response.ok) {
                this.showSuccess(changePasswordSuccess, 'パスワードを変更しました');
                this.clearPasswordForm();
            } else {
                this.showError(changePasswordError, data.error || 'パスワードの変更に失敗しました');
            }
        } catch (error) {
            console.error('Change password error:', error);
            this.showError(changePasswordError, 'パスワードの変更に失敗しました');
        }
    }

    clearPasswordForm() {
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        
        this.hideMessage(document.getElementById('changePasswordError'));
        this.hideMessage(document.getElementById('changePasswordSuccess'));
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new NippohApp();
});