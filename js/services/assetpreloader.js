/**
 * AssetPreloader
 * Preloads large assets during instructions screen to speed up app initialization
 */
export class AssetPreloader {
    constructor() {
        this.pathNetworkPromise = null;
        this.pathNetworkData = null;
    }

    /**
     * Start preloading path network
     */
async startPreloadPathNetwork(url) {
  if (this.pathNetworkPromise) {
    console.log('[Preload] Path network already loading');
    return this.pathNetworkPromise;
  }

  console.log('[Preload] Starting path network download...');

  this.pathNetworkPromise = fetch(url)
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      console.log('[Preload] Path network downloading...');
      return response.text(); 
    })
    .then(text => {
      this.pathNetworkData = text; 
      console.log(
        '[Preload] Path network cached:',
        (text.length / 1024 / 1024).toFixed(2),
        'MB (text)'
      );
      return text;
    })
    .catch(error => {
      console.warn('[Preload] Path network preload failed:', error);
      this.pathNetworkPromise = null;
      throw error;
    });

  return this.pathNetworkPromise;
}

    /**
     * Get preloaded path network data (or null if not ready)
     */
    getPathNetworkData() {
        return this.pathNetworkData;
    }

    /**
     * Check if path network is ready
     */
    isPathNetworkReady() {
        return this.pathNetworkData !== null;
    }

    /**
     * Wait for path network to finish loading
     */
    async waitForPathNetwork() {
        if (this.pathNetworkData) {
            return this.pathNetworkData;
        }
        if (this.pathNetworkPromise) {
            return await this.pathNetworkPromise;
        }
        return null;
    }
}


export const assetPreloader = new AssetPreloader();