export class AuthController {
    constructor(welcomeView) {
        this.welcomeView = welcomeView;
      
        
        this.setupEventListeners();
    }

   
    setupEventListeners() {
        const form = document.getElementById('login-form');
        form.addEventListener('submit', (e) => this.handleLogin(e));
    }

   async handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const code = document.getElementById('login-code').value.trim();
    
    try {
        const response = await fetch('https://trail-auth.andy-parker11.workers.dev/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, code })
        });
        
        const result = await response.json();
        
        if (result.success) {
            this.welcomeView.clearError();
            this.welcomeView.hide();
            sessionStorage.setItem('currentUser', username);
            document.dispatchEvent(new CustomEvent('userLoggedIn', { 
                detail: { username } 
            }));
        } else {
            this.welcomeView.showError('Invalid username or login code');
        }
    } catch (error) {
        console.error('Login error:', error);
        this.welcomeView.showError('Login failed. Please try again.');
    }
}
}