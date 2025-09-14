import { CHINESE_BROWSER } from "../constants";

export const isFlvBlackListBrowser = () => {
  const userAgent = navigator.userAgent;
  const blackList = [
    CHINESE_BROWSER.BROWSER_BAIDU,
    CHINESE_BROWSER.BROWSER_UC,
    CHINESE_BROWSER.BROWSER_QQ,
    CHINESE_BROWSER.BROWSER_BAIDU_PC,
    CHINESE_BROWSER.BROWSER_SOUGOU,
  ];
  for (let i = 0; i < blackList.length; i++) {
    if (userAgent.indexOf(blackList[i]) >= 0) {
      return true;
    }
  }
  return false;
};

export type BrowserInfo = {
  name: string;
  version: string;
};

// Detect which browser is used and the version of the browser family
export const detectBrowser = (): BrowserInfo => {
  const userAgent = navigator.userAgent;

  const browserRegexes: { name: string; regex: RegExp }[] = [
    { name: 'UC Browser', regex: /UCBrowser\/([\d.]+)/ },
    { name: 'QQ Browser', regex: /QQBrowser\/([\d.]+)/ },
    { name: 'MUI Browser', regex: /MiuiBrowser\/([\d.]+)/ },
    { name: 'MUI Phone', regex: /Mi\/([\d.]+)/ },
    { name: 'Baidu Mobile', regex: /baidubrowser\/([\d.]+)/ },
    { name: 'Baidu PC', regex: /BIDUBrowser\/([\d.]+)/ },
    { name: 'Chrome', regex: /Chrome\/([\d.]+)/ },
  ];

  for (const browser of browserRegexes) {
    const match = userAgent.match(browser.regex);
    if (match) {
      return {
        name: browser.name,
        version: match[1],
      };
    }
  }

  return {
    name: 'Unknown',
    version: 'Unknown',
  };
};

// Compare the browser version e.g.
// -1: v1 < v2, 0: v1 == v2, 1: v1 > v2
export const compareVersions = (v1: string, v2: string): number => {
  const a = v1.split('.').map(Number);
  const b = v2.split('.').map(Number);
  const len = Math.max(a.length, b.length);

  for (let i = 0; i < len; i++) {
    const num1 = a[i] || 0;
    const num2 = b[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
};

export const isMobile = () => {
  const regex = /Mobi|Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
  return regex.test(navigator.userAgent);
};

