/**
 * Turns raw HTTP User-Agent strings into friendly, human-readable Chinese device labels.
 */
export function parseReadableDevice(rawUa?: string | null): {
  os: string;
  browser: string;
  label: string;
  isMobile: boolean;
} {
  const ua = String(rawUa || '').trim();
  if (!ua) {
    return { os: '未知设备', browser: '未知浏览器', label: '未知设备 · 浏览器', isMobile: false };
  }

  let os = '桌面设备';
  let isMobile = false;
  if (/iPhone/i.test(ua)) {
    os = 'iPhone';
    isMobile = true;
  } else if (/iPad/i.test(ua)) {
    os = 'iPad';
    isMobile = true;
  } else if (/Android/i.test(ua)) {
    os = 'Android 手机';
    isMobile = true;
  } else if (/Windows NT 10|Windows NT 11/i.test(ua)) {
    os = 'Windows 电脑';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows 设备';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'macOS 电脑';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux 设备';
  }

  let browser = '网页浏览器';
  if (/MicroMessenger/i.test(ua)) browser = '微信内置浏览器';
  else if (/Edg\//i.test(ua)) browser = 'Edge 浏览器';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox 浏览器';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome 浏览器';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari 浏览器';

  return { os, browser, label: `${os} · ${browser}`, isMobile };
}
