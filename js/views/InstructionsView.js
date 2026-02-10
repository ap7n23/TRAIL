export class InstructionsView {
    constructor() {
        this.createInstructionsScreen();
    }

    createInstructionsScreen() {
        const instructionsHTML = `
            <div id="instructions-screen" class="welcome-overlay">
                <div class="welcome-container">
                    <div class="instructions-card">
                        <h1>Study Introduction</h1>
                        <div class="instructions-text">
                            <p><strong>Thanks for taking part in this study</strong>, where I am comparing routes plotted on a 2D OS map with those on a more visual 3D terrain-based map, and evaluating both against a number of key metrics.</p>
                            
                            <p>To do this, the user test asks you to <strong>plot two routes</strong>, each with a start point, a midpoint checkpoint, and a finish, all marked on the map. You will see either the 2D or 3D version first. Once you have plotted and saved the route, the other version will appear, allowing you to plot and save the second route.</p>
                            
                            <p>The route you are plotting is in the Lake District and is around <strong>16 to 20km</strong>, depending on the route you choose. For this exercise, the aim is to <strong>plot the shortest route in terms of time</strong>, taking into account your judgement on factors like steepness and ease of terrain.</p>
                            
                            <p>Both map versions have footpaths marked on them, but you don't have to stick to paths. However, it will be helpful if you can follow the actual route on the ground you are planning to take as closely as possible (rather than, for example, one-kilometre legs that fly over valleys or fall off the edge of ridges).</p>
                            
                            <p>There is a <strong>message/instructions box</strong> on each page to guide you through what you need to do at each step, so if you get stuck, do have a look at that, which should help. When you click "Proceed" at the bottom of the page, you will be taken to a <strong>Practice Zone</strong> page where you can try out navigating around the map and using the route plotting tools to get familiar with the interface before starting the actual test.</p>
                            
                            <p>At the end, there is a short Microsoft Forms questionnaire, which should take about 5 minutes to complete.</p>

                            <p class="ready-text">When you are ready, please press "Proceed" at the bottom of the panel and you will be taken to the Practice Zone.</p>
                        
                            </div>
                        <button id="start-evaluation-btn" class="start-btn">
                            Proceed*
                        </button>
                        <p class="proceed-disclaimer">*By clicking "Proceed" you confirm your consent to take part in this study, which has been approved by the University of Southampton ethics approval process (ERGO reference: 110501).</p>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', instructionsHTML);
        // Hide initially
        this.hide();
    }

    show() {
        document.getElementById('instructions-screen').style.display = 'flex';
    }

    hide() {
        document.getElementById('instructions-screen').style.display = 'none';
    }
}