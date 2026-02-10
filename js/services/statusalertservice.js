/**
 * StatusAlertService
 * Centralized service for all status alert messages
 */
class StatusAlertService {
  constructor() {}

  // ============================================
  // PRACTICE MODE MESSAGES
  // ============================================

  getPracticeNavigationMessage() {
    return (
      "Moving around the map using your mouse is easy...\n\n" +
      "– to zoom in or out, use scroll wheel or hold down right-click and move mouse\n" +
      "– to move the map around, hold left-click and move mouse\n" +
      "– to rotate the map and tilt it, either hold down scroll wheel or cmd(or ctrl)+left-click and move mouse\n\n" +
      "When you are happy with that, press \"Practice route plotting\" button and we'll have a go at that..."
    );
  }

  getPracticePlotStartMessage() {
    return (
      'Try plotting a route from the green "Start" to the red "Finish" - left-click the start point for the first waypoint, then move the mouse and left-click to add waypoints to the route.\n\n' +
      'To move the map, activate the mouse navigation tools by clicking "Move map" in the box at the bottom left. You can move, pan, and tilt in the same way you did earlier.\n\n' +
      'To return to adding waypoints, click "Return to route plotting" and carry on plotting your route.\n\n' +
      'If you want to move, add, or delete waypoints, click "Edit route" and the instructions will appear at the top.\n\n' +
      'You can delete your route at any point and start again by pressing "Practice route plotting" again.\n\n' +
      'When you have plotted your route, click "Finish and Save Route" and it will take you to the first of the two evaluation routes….'
    );
  }

  // ============================================
  // EVALUATION MODE MESSAGES
  // ============================================

  getEvaluationStartMessage() {
    return (
      'The aim is to plot a route from the green "Start" pin to the red "Finish" pin via the yellow "Checkpoint" pin.\n\n' +
      'For this exercise, you should plot the shortest route in terms of time, taking into account your judgment of factors such as steepness and ease of terrain.\n\n' +
      'You do not have to stick to marked footpaths. However, it will be helpful if you can plot the actual route on the ground you would plan to walk as closely as possible (rather than, for example, one-kilometre legs that fly over valleys or fall off the edge of ridges).\n\n' +
      'In this view, you can move and zoom in to look at potential routes and navigate to the start. When you begin route plotting, all options for editing the route will be available.\n\n' +
      'When you are ready, please click the "Plot route 1" button to start the first evaluation route.'
    );
  }

  getEvaluationPlotMessage(routeNumber) {
    return (
      `Plotting route ${routeNumber}. Left-click the start point for the first waypoint, then move the mouse and left-click to add waypoints to the route.\n\n` +
      `To move the map, activate the mouse navigation tools by clicking "Move map" in the box at the bottom left. You can move, pan, and tilt in the same way you did earlier.\n\n` +
      `To return to adding waypoints, click "Return to route plotting" and carry on plotting your route.\n\n` +
      `If you want to move, add, or delete waypoints, click "Edit route" and the instructions will appear at the top.\n\n` +
      `You can delete your route at any point and start again by clicking "Plot route ${routeNumber}" to restart plotting.\n\n` +
      `When you have plotted your route, click "Finish and Save Route". This will save the route (and give you the option to download it locally) and take you to the second route.`
    );
  }

  getEvaluationTransitionMessage(routeNumber) {
    return (
      `Plotting route ${routeNumber}. Left-click the start point for the first waypoint, then move the mouse and left-click to add waypoints to the route.\n\n` +
      `To move the map, activate the mouse navigation tools by clicking "Move map" in the box at the bottom left. You can move, pan, and tilt in the same way you did earlier.\n\n` +
      `To return to adding waypoints, click "Return to route plotting" and carry on plotting your route.\n\n` +
      `If you want to move, add, or delete waypoints, click "Edit route" and the instructions will appear at the top.\n\n` +
      `You can delete your route at any point and start again by clicking "Plot route ${routeNumber}" to restart plotting.\n\n` +
      `When you have plotted your route, click "Finish and Save Route". This will save the route (and give you the option to download it locally) and take you to the questionnaire.`
    );
  }

  // ============================================
  // EDIT MODE MESSAGES
  // ============================================

  getEditModeMessage() {
    return (
      "Route editing enabled...\n\n" +
      "– left-click on a waypoint to drag and move it\n" +
      "– right-click on a waypoint to delete a waypoint\n" +
      "– to insert a new waypoint, shift+left-click on a line between waypoints\n\n" +
      "Click \"Return to route plotting\" to continue adding waypoints to your route..."
    );
  }

  // ============================================
  // MOVE MAP MESSAGES
  // ============================================

  getMoveMapEnabledMessage() {
    return (
      "Move map mode enabled...\n\n" +
      "– to zoom in use scroll wheel or hold down right-click and move mouse\n" +
      "– to move the map around hold left-click and move mouse\n" +
      "– to rotate the map and tilt it, either hold down scroll wheel or cmd+left-click and move mouse\n\n" +
      "Click \"Return to route plotting\" to resume plotting..."
    );
  }

  getMoveMapDisabledInEditMessage() {
    return 'Move map is disabled while editing. Click "Return to route plotting" first.';
  }

  // ============================================
  // OTHER MESSAGES
  // ============================================

  getRouteDeletedMessage() {
    return 'Route deleted - restart route plotting to create a new route';
  }

  getNotEnoughWaypointsMessage() {
    return 'Need at least 3 waypoints to save - left-click to continue adding waypoints...';
  }

  getCompletionMessage() {
    return 'Thanks! Redirecting to questionnaire…';
  }
}

export default StatusAlertService;