export class WelcomeView {
    constructor() {
        this.createWelcomeScreen();
    }

    createWelcomeScreen() {
        const welcomeHTML = `
            <div id="welcome-screen" class="welcome-overlay">
                <div class="welcome-container">
                    <img src="data/Trail.png" alt="Logo" class="welcome-logo">
                    <div class="welcome-card">
                        <h1>Welcome to the Trail route planning evaluation</h1>
                        <h2>Please enter your credentials to continue</h2>
                        
                        <form id="login-form">
                            <input type="text" id="username" placeholder="Username" required>
                            <input type="password" id="login-code" placeholder="Login Code" required>
                            <div id="error-message" class="error-hidden"></div>
                            <button type="submit">Enter</button>
                        </form>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('afterbegin', welcomeHTML);
    }

    show() {
        document.getElementById('welcome-screen').style.display = 'flex';
    }

    hide() {
        document.getElementById('welcome-screen').style.display = 'none';
    }

    showError(message) {
        const errorEl = document.getElementById('error-message');
        errorEl.textContent = message;
        errorEl.className = 'error-visible';
    }

    clearError() {
        const errorEl = document.getElementById('error-message');
        errorEl.className = 'error-hidden';
    }
}