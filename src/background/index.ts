import { isMessage, type Message } from '../shared/messages';
import type { ResumeData } from '../parser/types';

// Background service worker — message router / coordinator. It is ephemeral:
// never hold long-lived in-memory state; always read from chrome.storage.

const RESUME_STORAGE_KEY = 'resumeData';

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isMessage(message)) {
    return false;
  }
  switch (message.type) {
    case 'AUTOFILL_ACTIVE_TAB':
      void injectIntoActiveTab();
      return false;
    case 'GET_RESUME_DATA':
      void respondWithResumeData(sendResponse);
      return true; // keep the channel open for the async response
    default:
      return false;
  }
});

// Inject the content script on demand using activeTab + scripting (least
// privilege) rather than a static <all_urls> content script.
async function injectIntoActiveTab(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) {
    return;
  }
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ['content/index.js'],
  });
}

async function respondWithResumeData(sendResponse: (response: Message) => void): Promise<void> {
  const stored = await chrome.storage.local.get(RESUME_STORAGE_KEY);
  const data = (stored[RESUME_STORAGE_KEY] as ResumeData | undefined) ?? null;
  sendResponse({ type: 'RESUME_DATA', data });
}
