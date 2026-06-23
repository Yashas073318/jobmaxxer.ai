import { planFills } from '../autofill/fieldMapper';
import { applyFills } from '../autofill/autofiller';
import { detectAts } from '../autofill/atsSelectors';
import { isMessage, type Message } from '../shared/messages';
import type { ResumeData } from '../parser/types';

// Content-script entry. Injected on demand when the user clicks Autofill.
// Asks the background coordinator for resume data, then fills the active
// page's form, skipping anything missing.

async function run(): Promise<void> {
  const data = await requestResumeData();
  if (data === null) {
    return; // no resume stored yet — nothing to fill
  }
  const platform = detectAts();
  const report = applyFills(planFills(data, platform), platform);
  const result: Message = {
    type: 'AUTOFILL_RESULT',
    filled: report.filled,
    skipped: report.skipped,
  };
  chrome.runtime.sendMessage(result);
}

function requestResumeData(): Promise<ResumeData | null> {
  return new Promise((resolve) => {
    const request: Message = { type: 'GET_RESUME_DATA' };
    chrome.runtime.sendMessage(request, (response: unknown) => {
      if (isMessage(response) && response.type === 'RESUME_DATA') {
        resolve(response.data);
        return;
      }
      resolve(null);
    });
  });
}

void run();
