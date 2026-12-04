/// <reference lib="dom" />
// Renders the closed branches (spec: closed-branches). Takes a document, an element and a view model.
// Every string is set as text. No markup is set, no anchor and no href is created. No import of src/page/.
import { closedLabel, positionNote, type ClosedBranchView, type ClosedView } from './view-model.js';

function make(doc: Document, tag: string, text?: string, className?: string): HTMLElement {
  const el = doc.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className !== undefined) el.className = className;
  return el;
}

function branchItem(doc: Document, b: ClosedBranchView): HTMLElement {
  const li = make(doc, 'li', undefined, 'closed-branch');
  li.appendChild(make(doc, 'span', `${b.instName} `, 'closed-bank'));
  // The address and the date stand in the struck-out element, and nowhere else.
  li.appendChild(make(doc, 's', `${b.addressLine}; ${closedLabel(b.closingDate)}`));
  if (b.positionNotRecorded) {
    li.appendChild(make(doc, 'span', ` ${positionNote(b.offZip)}`, 'position-note'));
  }
  return li;
}

export function renderClosed(doc: Document, root: HTMLElement, view: ClosedView): void {
  root.replaceChildren();
  if (view.kind === 'hidden') return;
  if (view.kind === 'not-loaded') {
    root.appendChild(make(doc, 'p', view.message, 'closings-not-loaded'));
    return;
  }
  if (view.noneClosedStatement !== null) {
    root.appendChild(make(doc, 'p', view.noneClosedStatement, 'closings-none'));
  } else {
    const list = make(doc, 'ul', undefined, 'closed-branches');
    for (const b of view.branches) list.appendChild(branchItem(doc, b));
    root.appendChild(list);
  }
  root.appendChild(make(doc, 'p', view.summary.closedTotalLine, 'closed-total'));
  const years = make(doc, 'ul', undefined, 'closed-years');
  years.appendChild(make(doc, 'li', view.summary.beforeLine));
  for (const y of view.summary.yearLines) years.appendChild(make(doc, 'li', `${y.year}: ${y.count}`));
  root.appendChild(years);
  root.appendChild(make(doc, 'p', view.dateLabel, 'closings-date'));
}
