/**
 * Utility helper methods for formatting and device detection.
 */

export interface DeviceInfo {
  name: string;
  os: string;
  browser: string;
  type: 'mobile' | 'tablet' | 'desktop';
}

/**
 * Detects device information from user agent.
 */
export function getDeviceInfo(): DeviceInfo {
  const ua = navigator.userAgent;
  let os = 'Unknown OS';
  let browser = 'Unknown Browser';
  let type: 'mobile' | 'tablet' | 'desktop' = 'desktop';

  // OS detection
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/macintosh|mac os x/i.test(ua)) os = 'macOS';
  else if (/iphone|ipad|ipod/i.test(ua)) {
    os = 'iOS';
    type = /ipad/i.test(ua) ? 'tablet' : 'mobile';
  } else if (/android/i.test(ua)) {
    os = 'Android';
    type = /tablet/i.test(ua) ? 'tablet' : 'mobile';
  } else if (/linux/i.test(ua)) os = 'Linux';

  // Browser detection
  if (/chrome|crios/i.test(ua) && !/edge|edg/i.test(ua) && !/opr/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/edge|edg/i.test(ua)) browser = 'Edge';
  else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/opera|opr/i.test(ua)) browser = 'Opera';

  // Device Name formulation
  let name = `${os} (${browser})`;
  if (type === 'mobile') {
    if (/iphone/i.test(ua)) name = 'iPhone';
    else if (/samsung/i.test(ua)) name = 'Samsung Phone';
    else name = 'Android Mobile';
  } else if (type === 'tablet') {
    if (/ipad/i.test(ua)) name = 'iPad';
    else name = 'Android Tablet';
  } else {
    if (os === 'Windows') name = 'Windows Laptop';
    else if (os === 'macOS') name = 'MacBook';
    else name = 'Desktop PC';
  }

  return { name, os, browser, type };
}

/**
 * Formats a number of bytes into a human-readable string.
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Formats seconds into a human-readable duration (e.g. 1m 15s).
 */
export function formatTime(seconds: number): string {
  if (seconds === Infinity || isNaN(seconds)) return '--';
  if (seconds < 1) return '0s';
  
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);

  if (m > 0) {
    return `${m}m ${s}s`;
  }
  return `${s}s`;
}

/**
 * Calculates current transfer rate and estimated time to completion.
 */
export interface TransferMetrics {
  speed: string; // e.g. "2.4 MB/s"
  speedBytes: number;
  eta: string;   // e.g. "12s"
}

export function calculateMetrics(
  bytesTransferred: number,
  totalBytes: number,
  timeElapsedMs: number
): TransferMetrics {
  if (timeElapsedMs <= 0 || bytesTransferred <= 0) {
    return { speed: '0 B/s', speedBytes: 0, eta: 'Calculating...' };
  }

  const speedBytesPerSec = (bytesTransferred / timeElapsedMs) * 1000;
  const remainingBytes = totalBytes - bytesTransferred;
  const remainingSeconds = speedBytesPerSec > 0 ? remainingBytes / speedBytesPerSec : 0;

  let speedFormatted = formatBytes(speedBytesPerSec) + '/s';
  let etaFormatted = remainingSeconds > 0 ? formatTime(remainingSeconds) : '0s';

  if (bytesTransferred >= totalBytes) {
    speedFormatted = 'Finished';
    etaFormatted = '0s';
  }

  return {
    speed: speedFormatted,
    speedBytes: speedBytesPerSec,
    eta: etaFormatted,
  };
}
