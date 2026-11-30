/** The service worker: forwards a press of the toolbar icon (SPEC-002 §3). */
import { onActionClicked } from "./action";

chrome.action.onClicked.addListener((tab) => onActionClicked(chrome, tab));
