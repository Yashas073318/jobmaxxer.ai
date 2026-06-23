import { isMessage, type Message } from '../shared/messages';
import { parseResume } from '../parser/resumeParser';

// Popup UI — triggers autofill on the active tab via the background worker,
// and lets the user paste resume text to parse and store as ResumeData.
// Must match the storage key read by background/index.ts.
const RESUME_STORAGE_KEY = 'resumeData';

const button = document.getElementById('autofill');
const status = document.getElementById('status');
const saveButton = document.getElementById('saveResume');
const resumeTextarea = document.getElementById('resumeText');

button?.addEventListener('click', () => {
  setStatus('Filling...');
  const message: Message = { type: 'AUTOFILL_ACTIVE_TAB' };
  chrome.runtime.sendMessage(message);
});

saveButton?.addEventListener('click', () => {
  void saveResume();
});

async function saveResume(): Promise<void> {
  if (!(resumeTextarea instanceof HTMLTextAreaElement)) {
    return;
  }
  const text = resumeTextarea.value.trim();
  if (text.length === 0) {
    setStatus('Paste resume text first.');
    return;
  }
  const resumeData = parseResume(text);
  await chrome.storage.local.set({ [RESUME_STORAGE_KEY]: resumeData });
  setStatus('Resume saved.');
}

chrome.runtime.onMessage.addListener((message: unknown) => {
  if (isMessage(message) && message.type === 'AUTOFILL_RESULT') {
    setStatus(`Filled ${message.filled}, skipped ${message.skipped}.`);
  }
});

function setStatus(text: string): void {
  if (status !== null) {
    status.textContent = text;
  }
}
