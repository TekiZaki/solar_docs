// ---
// Summary:
// - Purpose: Dynamic injection of custom and non-excluded user photo slots into OpenXML tables and relationships
// - Role: Infrastructure / Export helper
// - Depends on: jszip, src/types/schema.ts, ./docxExport.ts
// - Key Responsibilities: Regroup customized/filtered phases in flat saved order, wire drawing blip rIds, and prune empty cells/tables
// ---

import type JSZip from 'jszip';
import type { MaintenanceReportState, PhotoSlot } from '../types/schema';
import {
  W_NS,
  applyDrawingExtents,
  setTcText,
  resolveSlotBytes,
} from './docxExport';
import { PHOTO_SLOTS_CATALOG } from '../constants/photoSlots';

function setDrawingBlip(drawing: Element, rId: string): void {
  const blip = drawing.getElementsByTagName('a:blip')[0] || drawing.querySelector('*|blip');
  if (blip) blip.setAttribute('r:embed', rId);
  applyDrawingExtents(drawing);
}

interface PhotoPosition {
  drawing: Element;
  dateCell: Element;
  capCell: Element;
}

// Ordered photo cells of phase template tables in document order.
function collectPhasePhotoPositions(phaseTables: Element[]): PhotoPosition[] {
  const positions: PhotoPosition[] = [];
  for (const tbl of phaseTables) {
    const rows = Array.from(tbl.getElementsByTagNameNS(W_NS, 'tr'));
    for (let r = 0; r < rows.length; r++) {
      const drawings = Array.from(rows[r].getElementsByTagNameNS(W_NS, 'drawing'));
      if (drawings.length === 0) continue;
      const capRow = rows[r + 1];
      if (!capRow) continue;
      const capCells = Array.from(capRow.getElementsByTagNameNS(W_NS, 'tc'));
      drawings.forEach((drawing, di) => {
        const dateCell = capCells[di * 2];
        const capCell = capCells[di * 2 + 1];
        if (drawing && dateCell && capCell) positions.push({ drawing, dateCell, capCell });
      });
    }
  }
  return positions;
}

function collapseTableToSingleColumn(tbl: Element, keepRightSide = false): void {
  const grid = tbl.getElementsByTagNameNS(W_NS, 'tblGrid')[0];
  if (!grid) return;
  const cols = Array.from(grid.getElementsByTagNameNS(W_NS, 'gridCol'));
  if (cols.length < 4) return;

  const removeIndices = keepRightSide ? [0, 1] : [2, 3];
  for (const idx of removeIndices) {
    cols[idx].parentNode?.removeChild(cols[idx]);
  }
  const remainingCols = Array.from(grid.getElementsByTagNameNS(W_NS, 'gridCol'));
  const totalW = remainingCols.reduce(
    (sum, col) => sum + (parseInt(col.getAttribute('w:w') || '0', 10) || 0),
    0
  );
  if (totalW > 0) {
    const tblPr = tbl.getElementsByTagNameNS(W_NS, 'tblPr')[0];
    const tblW = tblPr?.getElementsByTagNameNS(W_NS, 'tblW')[0];
    if (tblW) tblW.setAttribute('w:w', String(totalW));
  }
}

function setRowGridAfter(row: Element, colsCount: number, widthDxa: number): void {
  const doc = row.ownerDocument;
  let trPr = row.getElementsByTagNameNS(W_NS, 'trPr')[0];
  if (!trPr) {
    trPr = doc.createElementNS(W_NS, 'w:trPr');
    row.insertBefore(trPr, row.firstChild);
  }
  for (const tag of ['gridAfter', 'wAfter'] as const) {
    for (const el of Array.from(trPr.getElementsByTagNameNS(W_NS, tag))) {
      trPr.removeChild(el);
    }
  }
  const gridAfter = doc.createElementNS(W_NS, 'w:gridAfter');
  gridAfter.setAttribute('w:val', String(colsCount));
  trPr.appendChild(gridAfter);

  const wAfter = doc.createElementNS(W_NS, 'w:wAfter');
  wAfter.setAttribute('w:w', String(widthDxa));
  wAfter.setAttribute('w:type', 'dxa');
  trPr.appendChild(wAfter);
}

function pruneEmptyCellsAndTables(tbl: Element): void {
  const rows = Array.from(tbl.getElementsByTagNameNS(W_NS, 'tr'));
  const photoRowPairs: Array<{ photoRow: Element; capRow: Element; hadTwoCells: boolean }> = [];

  for (let r = 0; r < rows.length - 1; r++) {
    const photoRow = rows[r];
    const capRow = rows[r + 1];
    const photoTcs = Array.from(photoRow.getElementsByTagNameNS(W_NS, 'tc'));
    const capTcs = Array.from(capRow.getElementsByTagNameNS(W_NS, 'tc'));
    // Photo+caption pair: photo row has 1 or 2 cells and caption row has 2x cells
    if (
      (photoTcs.length === 1 && capTcs.length === 2) ||
      (photoTcs.length === 2 && capTcs.length === 4)
    ) {
      photoRowPairs.push({ photoRow, capRow, hadTwoCells: photoTcs.length === 2 });
      r += 1;
    }
  }

  let hasSingleHalfRow = false;
  let singleKeptRight = false;

  for (const pair of photoRowPairs) {
    const photoTcs = Array.from(pair.photoRow.getElementsByTagNameNS(W_NS, 'tc'));
    const capTcs = Array.from(pair.capRow.getElementsByTagNameNS(W_NS, 'tc'));
    const kept = photoTcs.map((tc) => tc.getElementsByTagNameNS(W_NS, 'drawing').length > 0);
    const keptCount = kept.filter(Boolean).length;

    if (keptCount === 0) {
      pair.photoRow.parentNode?.removeChild(pair.photoRow);
      pair.capRow.parentNode?.removeChild(pair.capRow);
    } else if (pair.hadTwoCells && keptCount === 1) {
      const emptyIdx = kept[0] ? 1 : 0;
      photoTcs[emptyIdx]?.parentNode?.removeChild(photoTcs[emptyIdx]);
      capTcs[emptyIdx * 2]?.parentNode?.removeChild(capTcs[emptyIdx * 2]);
      capTcs[emptyIdx * 2 + 1]?.parentNode?.removeChild(capTcs[emptyIdx * 2 + 1]);
      hasSingleHalfRow = true;
      singleKeptRight = emptyIdx === 0;
    }
  }

  const remainingRows = Array.from(tbl.getElementsByTagNameNS(W_NS, 'tr'));
  if (remainingRows.length === 0) {
    tbl.parentNode?.removeChild(tbl);
    return;
  }

  if (hasSingleHalfRow) {
    const hasFullWidthRow = remainingRows.some((r) => {
      const tcs = r.getElementsByTagNameNS(W_NS, 'tc');
      if (tcs.length === 1) {
        const span = tcs[0].getElementsByTagNameNS(W_NS, 'gridSpan')[0]?.getAttribute('w:val');
        return span === '4';
      }
      return tcs.length >= 2 && r.getElementsByTagNameNS(W_NS, 'drawing').length >= 2;
    });

    if (!hasFullWidthRow) {
      collapseTableToSingleColumn(tbl, singleKeptRight);
    } else {
      for (const pair of photoRowPairs) {
        if (!pair.photoRow.parentNode) continue;
        const tcs = pair.photoRow.getElementsByTagNameNS(W_NS, 'tc');
        if (tcs.length === 1) {
          setRowGridAfter(pair.photoRow, 2, 4394);
          setRowGridAfter(pair.capRow, 2, 4394);
        }
      }
    }
  }
}

function fillOverflowPair(
  template2Photo: Element,
  anchor: Element,
  s1: PhotoSlot,
  s2: PhotoSlot | undefined
): Element {
  const tblClone = template2Photo.cloneNode(true) as Element;
  const rows = tblClone.getElementsByTagNameNS(W_NS, 'tr');
  const photoCells = Array.from(rows[0].getElementsByTagNameNS(W_NS, 'tc'));
  const drawings = rows[0].getElementsByTagNameNS(W_NS, 'drawing');
  const capCells = Array.from(rows[1].getElementsByTagNameNS(W_NS, 'tc'));

  if (drawings[0]) setDrawingBlip(drawings[0], s1.rId);
  if (capCells.length >= 2) {
    setTcText(capCells[0], s1.date);
    setTcText(capCells[1], s1.caption);
  }
  if (s2) {
    if (drawings[1]) setDrawingBlip(drawings[1], s2.rId);
    if (capCells.length >= 4) {
      setTcText(capCells[2], s2.date);
      setTcText(capCells[3], s2.caption);
    }
  } else {
    photoCells[1]?.parentNode?.removeChild(photoCells[1]);
    capCells[2]?.parentNode?.removeChild(capCells[2]);
    capCells[3]?.parentNode?.removeChild(capCells[3]);
    collapseTableToSingleColumn(tblClone, false);
  }
  anchor.parentNode?.insertBefore(tblClone, anchor.nextSibling);
  return tblClone;
}

function getBlipElements(tbl: Element): Element[] {
  const nsBlips = Array.from(
    tbl.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')
  );
  if (nsBlips.length > 0) return nsBlips;
  const tagBlips = Array.from(tbl.getElementsByTagName('a:blip'));
  if (tagBlips.length > 0) return tagBlips;
  const querySelectorAll = (tbl as unknown as { querySelectorAll?: (s: string) => NodeListOf<Element> })
    .querySelectorAll;
  return typeof querySelectorAll === 'function' ? Array.from(querySelectorAll.call(tbl, '*|blip')) : [];
}

function getBlipEmbed(blip: Element): string | null {
  return (
    blip.getAttribute('r:embed') ||
    blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') ||
    blip.getAttribute('embed')
  );
}

function findTableContainingSlot(
  tables: HTMLCollectionOf<Element> | Element[],
  slotId: string
): Element | undefined {
  const meta = PHOTO_SLOTS_CATALOG.find((c) => c.id === slotId);
  const targetRId = meta ? meta.rId : `rId_${slotId}`;

  for (let i = 0; i < tables.length; i++) {
    const tbl = tables[i];
    const blips = getBlipElements(tbl);
    for (let j = 0; j < blips.length; j++) {
      if (getBlipEmbed(blips[j]) === targetRId) {
        return tbl;
      }
    }
  }
  return undefined;
}

export async function injectCustomPhotos(
  zip: JSZip,
  tables: HTMLCollectionOf<Element>,
  state: MaintenanceReportState,
  plBytes: Uint8Array
): Promise<void> {
  const hiddenPhases = new Set<string>(state.hiddenPhases ?? []);
  const customSlots = Object.values(state.photoSlots).filter(
    (s) => s.isCustom && !s.excludeFromDocx && !hiddenPhases.has(s.phaseKey)
  );
  const hasAnyExclusion = Object.values(state.photoSlots).some(
    (s) => s.excludeFromDocx && !hiddenPhases.has(s.phaseKey)
  );
  if (customSlots.length === 0 && !hasAnyExclusion) return;

  if (customSlots.length > 0) {
    let relsXml = (await zip.file('word/_rels/document.xml.rels')?.async('string')) || '';
    for (const slot of customSlots) {
      const zipPath = `word/${slot.mediaTarget}`;
      const bytes = await resolveSlotBytes(slot, plBytes);
      zip.file(zipPath, bytes);
      if (!relsXml.includes(`Id="${slot.rId}"`)) {
        const relTag = `<Relationship Id="${slot.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${slot.mediaTarget}"/>\n</Relationships>`;
        relsXml = relsXml.replace('</Relationships>', relTag);
      }
    }
    zip.file('word/_rels/document.xml.rels', relsXml);
  }

  const template2Photo = tables[29]?.cloneNode(true) as Element | undefined;

  const phases: PhotoSlot['phaseKey'][] = ['physical', 'pre_measure', 'cleaning', 'post_measure'];
  const docOrder = Array.from(tables);

  for (const phaseKey of phases) {
    if (hiddenPhases.has(phaseKey)) continue;
    const phaseSlots = Object.values(state.photoSlots).filter((s) => s.phaseKey === phaseKey);
    // Untouched phases keep byte-identical template pairing
    if (!phaseSlots.some((s) => s.isCustom || s.excludeFromDocx)) continue;

    // Template tables of this phase in document order
    const seen = new Set<Element>();
    const phaseTables: Element[] = [];
    for (const meta of PHOTO_SLOTS_CATALOG.filter((c) => c.phaseKey === phaseKey)) {
      const found = findTableContainingSlot(tables, meta.id);
      if (found && !seen.has(found)) {
        seen.add(found);
        phaseTables.push(found);
      }
    }
    phaseTables.sort((a, b) => docOrder.indexOf(a) - docOrder.indexOf(b));
    if (phaseTables.length === 0 || !template2Photo) continue;

    // Flat saved order fills template cells sequentially, omitting excluded cards
    const includedSlots = phaseSlots.filter((s) => !s.excludeFromDocx);
    const positions = collectPhasePhotoPositions(phaseTables);
    const overflow: PhotoSlot[] = [];
    positions.forEach((pos, idx) => {
      if (idx < includedSlots.length) {
        const slot = includedSlots[idx];
        setDrawingBlip(pos.drawing, slot.rId);
        setTcText(pos.dateCell, slot.date);
        setTcText(pos.capCell, slot.caption);
      } else {
        pos.drawing.parentNode?.removeChild(pos.drawing);
        setTcText(pos.dateCell, '', true);
        setTcText(pos.capCell, '', true);
      }
    });
    for (let idx = positions.length; idx < includedSlots.length; idx++) {
      overflow.push(includedSlots[idx]);
    }

    // Prune empty cells/rows and completely empty tables so hidden cards leave zero blank boxes
    let lastRemainingTable: Element | undefined;
    for (const tbl of phaseTables) {
      pruneEmptyCellsAndTables(tbl);
      if (tbl.parentNode) {
        lastRemainingTable = tbl;
      }
    }

    let anchor: Element = lastRemainingTable || phaseTables[phaseTables.length - 1];
    if (anchor.parentNode) {
      for (let c = 0; c < overflow.length; c += 2) {
        anchor = fillOverflowPair(template2Photo, anchor, overflow[c], overflow[c + 1]);
      }
    }
  }
}
